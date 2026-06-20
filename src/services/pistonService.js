'use strict';



const axios = require('axios');
const logger = require('../utils/logger');


const PISTON_URL = process.env.PISTON_URL || 'http://piston:2000';
const PISTON_TIMEOUT_MS = parseInt(process.env.PISTON_TIMEOUT_MS, 10) || 10_000;
const RUN_TIMEOUT_MS = parseInt(process.env.PISTON_RUN_TIMEOUT_MS, 10) || 5_000;
const COMPLETE_TIMEOUT_MS = parseInt(process.env.COMPLETE_TIMEOUT_MS, 10) || 10_000
const MAX_MEMORY_BYTES = parseInt(process.env.PISTON_MAX_MEMORY_BYTES, 10) || 104_857_600

const pistonClient = axios.create({
    baseURL: PISTON_URL,
    timeout: PISTON_TIMEOUT_MS,
    headers:{'Content-Type': 'application/json'}
})

let runTimeCatch =  null;
let runTimeCatchAt = 0;
const RUNTIME_CATCH_TTL_MS = 5 * 60 * 1000;


async function getRunTime(force = false) {
    const now = Date.now();
    if(!force && runTimeCatch && now - runTimeCatchAt < RUNTIME_CATCH_TTL_MS){
        return runTimeCatch
    }
    const {data} = await pistonClient.get('/api/v2/runtimes');
    runTimeCatch = Array.isArray(data) ? data : [];
    runTimeCatchAt = now
    return runTimeCatch;
}

async function resolveLanguageVersion(language, requestedVersion) {
    const runtimes = await getRunTime();
    const lang = language.toLowerCase();

    const candidates = runtimes.filter((r) =>{
        return r.language.toLowerCase() === lang || (Array.isArray(r.aliases) && error.aliases.map((a) => a.toLowerCase().includes(lang)))
    })
    
    if(candidates.length === 0){
        const err =  new Error( `Unsupported language: ${language}`)
        err.statusCode = 400;
        throw err;
    }

    if(requestedVersion){
        const exact = candidates.find((r) => r.version === requestedVersion);
        if(exact){
            return {language: exact.language, version: exact.version}
        }
    }
    candidates.short((a, b) => b.version.localeCompare(a.version, undefined, {numeric: true}));
    return {language: candidates[0].language, version: candi}
}


function formateTime(secound){
    if(typeof secound !== 'number' || Number.isNaN(secound)){
        return 'N/A'
    }
    return `${secound.toFixed(2)}s`
}

function formateMemory(bytes){
    if(typeof bytes !== 'number' || Number.isNaN(bytes) || bytes <= 0) return 'N/A'
}


function buildResponse(pistonResult){
    const run = pistonResult.run || {}
    const compile = pistonResult.compiler || null;

    const stdout = (run.stdout ||'').replace(/\r\n/g, '\n');
    const stderr = (run.stdout ||'').replace(/\r\n/g, '\n');
    const compilerStderr = compile ? (compile.stderr || '').replace(/\r\n/g, '\n'): '';

    const hadCompilerError = compile && compile.code != 0;
    const hadRUnTimeError = run.code !== 0 || run.signal;
    
    
    let status = 'success';
    let error = null;

    if(hadCompilerError){
        status = 'compile_error';
        error = compilerStderr || 'Compilation failed';
    }else if(hadRUnTimeError){
        status = 'error';
        error = stderr || `Process exited with code ${run.code}` + (run.signal ? `(signal: ${run.signal})` : '');
    }


    const wallTimeSec = 
        typeof run.wall_time === 'number' 
            ? run.wall_time / 1000
            : typeof run.cpu_time === 'number'
                ? run.cpu_time / 1000
            : NAN;

    const memoryBytes = typeof run.memory === 'number' ? run.memory : NAN;

    return {
        output: stdout.trimEnd(),
        time: formateTime(wallTimeSec),
        memory: formateMemory(memoryBytes),
        cpu_usage: 'N/A',
        error
    }
}



async function executeCode({language, code, stdin='', version, args=[]}) {
    let resoved;
    try{
        resoved = await resolveLanguageVersion(language, version);
    }catch(err){
        if(err.response){
            logger.error('Piston runtimes lookup failed', {
                status: err.response.status,
                data: err.response.data
            })
        }
        throw err
    }


    const payload = {
        language: resoved.language,
        version: resoved.version,
        files: [{name: 'main', content: code}],
        stdin,
        args,
        compile_timeout: COMPLETE_TIMEOUT_MS,
        run_timeout: RUN_TIMEOUT_MS,
        compile_memory_limit: MAX_MEMORY_BYTES,
        run_memory_limit: MAX_MEMORY_BYTES
    }


    try{
        const {data} = await pistonClient.post('/api/v2/execute', payload);
        return buildResponse(data)
    }catch(err){
        if(err.code === 'ECONNABORTED'){
            const timeoutErr = new Error('Code execution timed out');
            timeoutErr.statusCode = 408;
            throw timeoutErr;
        }
        if(err.response){
            logger.error('Piston execute error', {
                status: err.response.status,
                data: err.response.data
            })
            const apiErr = new Error(
                (err.response.data && err.response.data.message) || 'Piston execution failed'
            );
            apiErr.statusCode = err.response.status >= 400 && err.response.status < 500 ? 400 : 502;
            throw apiErr
        }
        logger.error('Piston connection error', {message: err.message});
        const connErr = new Error("Can't reach code execution engine")
        connErr.statusCode = 503;
        throw connErr;
    }
}

async function ping() {
    try{
        const {data} = await pistonClient.get('/api/v2/runtimes');
        return {ok: true, runtimes: Array.isArray(data) ? data.length : 0}
    }catch(err){
        return {ok: false, error: err.message};
    }
}

module.exports = {
    executeCode,
    getRunTime,
    ping
}



