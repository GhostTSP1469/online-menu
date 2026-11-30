import type {SyncEvent} from '~/types'

type Listener=(event:SyncEvent)=>void

const listeners:Listener[]=[]
let channel:BroadcastChannel|null=null

function emit(event:SyncEvent){
    for(const listener of listeners.slice()){
        listener(event)
    }
}

function getChannel(){
    if(!channel&&typeof BroadcastChannel!=='undefined'){
        channel=new BroadcastChannel('r-checker')
        channel.onmessage=message=>{
            emit(message.data)
        }
    }
    return channel
}

export function onChange(cb:Listener){
    getChannel()
    listeners.push(cb)
    return ()=>{
        const index=listeners.indexOf(cb)
        if(index!==-1){
            listeners.splice(index,1)
        }
    }
}

export function notify(event:SyncEvent){
    const current=getChannel()
    if(current){
        current.postMessage(event)
    }
    emit(event)
}
