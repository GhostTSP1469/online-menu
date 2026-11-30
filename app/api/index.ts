import type {Api} from '~/types/api'
import {createHttpApi} from './http'
import {createMockApi} from './mock'
import {withOutbox} from './outbox'

let instance:Api|null=null

export function useApi():Api{
    if(!instance){
        const config=useRuntimeConfig()
        if(config.public.apiMode==='http'){
            instance=withOutbox(createHttpApi(String(config.public.apiBase)))
        }else{
            instance=withOutbox(createMockApi())
        }
    }
    return instance
}
