import {defineStore} from 'pinia'
import {ref} from 'vue'
import {getStatus,onStatus,flush as flushOutbox,setOffline as setOfflineMode,clearError as clearOutboxError} from '~/api/outbox'

export const useSyncStore=defineStore('sync',()=>{
    const first=getStatus()
    const online=ref(first.online)
    const pending=ref(first.pending)
    const lastError=ref(first.lastError)
    const simulatedOffline=ref(false)

    onStatus(status=>{
        online.value=status.online
        pending.value=status.pending
        lastError.value=status.lastError
    })

    function setOffline(value:boolean){
        simulatedOffline.value=value
        setOfflineMode(value)
    }

    async function flush(){
        await flushOutbox()
    }

    function clearError(){
        clearOutboxError()
    }

    return {online,pending,lastError,simulatedOffline,setOffline,flush,clearError}
})
