import type {Api} from '~/types/api'
import {ApiError} from '~/types/api'
import type {SyncStatus} from '~/types'

type Method=(...args:unknown[])=>Promise<unknown>
type OutboxItem={id:string,method:string,args:unknown[],at:string,by:number|null}
type StatusListener=(status:SyncStatus)=>void

const storageKey='rc-outbox'
const listeners:StatusListener[]=[]
let target:Record<string,Method>|null=null
let simulated=false
let flushing=false
let lastError=''
let watching=false

const onlineOnly=['voidOrder','createEmployee','updateEmployee','deleteEmployee','printDocument','refundOrder']

function hasSecret(name:string,args:unknown[]){
    if(onlineOnly.includes(name)){
        return true
    }
    if(name==='applyDiscount'||name==='applyMarkup'){
        return typeof args[2]==='string'&&args[2]!==''
    }
    return false
}

function currentEmployeeId(){
    try{
        const raw=localStorage.getItem('rc-auth')
        if(raw){
            const saved=JSON.parse(raw)
            if(saved&&saved.employee&&typeof saved.employee.id==='number'){
                return saved.employee.id as number
            }
        }
    }catch(error){
        return null
    }
    return null
}

function isRead(name:string){
    return name==='login'||name.startsWith('get')||name.startsWith('find')
}

function readQueue():OutboxItem[]{
    try{
        const raw=localStorage.getItem(storageKey)
        if(raw){
            const list=JSON.parse(raw)
            if(Array.isArray(list)){
                return list
            }
        }
    }catch(error){
        return []
    }
    return []
}

function writeQueue(list:OutboxItem[]){
    try{
        localStorage.setItem(storageKey,JSON.stringify(list))
    }catch(error){
        return
    }
}

function isOnline(){
    if(simulated){
        return false
    }
    if(typeof navigator!=='undefined'&&navigator.onLine===false){
        return false
    }
    return true
}

export function getStatus():SyncStatus{
    return {online:isOnline(),pending:readQueue().length,lastError}
}

function changed(){
    const status=getStatus()
    for(const listener of listeners.slice()){
        listener(status)
    }
}

export function onStatus(cb:StatusListener){
    listeners.push(cb)
    return ()=>{
        const index=listeners.indexOf(cb)
        if(index!==-1){
            listeners.splice(index,1)
        }
    }
}

function enqueue(method:string,args:unknown[]){
    if(hasSecret(method,args)){
        return new ApiError(0,'Нет связи')
    }
    const list=readQueue()
    list.push({id:Date.now()+'-'+Math.random(),method,args,at:new Date().toISOString(),by:currentEmployeeId()})
    writeQueue(list)
    changed()
    return new ApiError(0,'Нет связи, действие в очереди')
}

export async function flush(){
    if(flushing||!target||!isOnline()){
        return
    }
    flushing=true
    try{
        let list=readQueue()
        while(list.length){
            const item=list[0]!
            if(item.by!==undefined&&item.by!==null&&item.by!==currentEmployeeId()){
                lastError='В очереди действия другого сотрудника'
                break
            }
            const method=target[item.method]
            if(method){
                try{
                    await method(...item.args)
                }catch(error){
                    if(error instanceof ApiError&&error.status===0){
                        break
                    }
                    lastError=item.method+': '+String((error as Error).message)
                }
            }
            list=readQueue()
            if(list.length&&list[0]!.id===item.id){
                list.shift()
                writeQueue(list)
            }
            changed()
        }
    }finally{
        flushing=false
        changed()
    }
}

export function setOffline(value:boolean){
    simulated=value
    changed()
    if(!value){
        flush()
    }
}

export function clearError(){
    lastError=''
    changed()
}

function watchNetwork(){
    if(watching||typeof window==='undefined'){
        return
    }
    watching=true
    window.addEventListener('online',()=>{
        changed()
        flush()
    })
    window.addEventListener('offline',()=>{
        changed()
    })
}

export function withOutbox(api:Api):Api{
    const source=api as unknown as Record<string,Method>
    const result:Record<string,Method>={}
    for(const name of Object.keys(source)){
        const method=source[name]!
        if(isRead(name)){
            result[name]=method
            continue
        }
        result[name]=async(...args:unknown[])=>{
            if(!isOnline()){
                throw enqueue(name,args)
            }
            if(name==='printDocument'){
                try{
                    return await method(...args)
                }catch(error){
                    if(error instanceof ApiError&&error.status===0){
                        throw enqueue(name,args)
                    }
                    throw error
                }
            }
            if(readQueue().length){
                await flush()
            }
            if(readQueue().length){
                throw enqueue(name,args)
            }
            try{
                return await method(...args)
            }catch(error){
                if(error instanceof ApiError&&error.status===0){
                    throw enqueue(name,args)
                }
                throw error
            }
        }
    }
    target=source
    watchNetwork()
    return result as unknown as Api
}
