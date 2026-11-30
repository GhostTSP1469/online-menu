export function sleep(ms:number){
    return new Promise<void>(resolve=>setTimeout(resolve,ms))
}

export async function delay(){
    await sleep(150+Math.floor(Math.random()*150))
}

export function copy<T>(value:T):T{
    return JSON.parse(JSON.stringify(value))
}
