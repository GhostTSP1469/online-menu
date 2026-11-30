import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {Employee,Right} from '~/types'
import {useApi} from '~/api'

const storageKey='rc-auth'

type Saved={employee:Employee,token:string}

function writeLocal(value:Saved|null){
    try{
        if(value){
            localStorage.setItem(storageKey,JSON.stringify(value))
        }else{
            localStorage.removeItem(storageKey)
        }
    }catch(error){
        return
    }
}

export const useAuthStore=defineStore('auth',()=>{
    const cookie=useCookie<Saved|null>(storageKey,{maxAge:60*60*12,sameSite:'strict',default:()=>null})
    const employee=ref<Employee|null>(null)
    const token=ref('')
    if(cookie.value&&cookie.value.employee&&cookie.value.token){
        employee.value=cookie.value.employee
        token.value=String(cookie.value.token)
        writeLocal(cookie.value)
    }

    async function login(pin:string){
        const result=await useApi().login(pin)
        employee.value=result.employee
        token.value=result.token
        const saved={employee:result.employee,token:result.token}
        cookie.value=saved
        writeLocal(saved)
        return result.employee
    }

    function logout(){
        employee.value=null
        token.value=''
        cookie.value=null
        writeLocal(null)
    }

    function can(right:Right){
        if(!employee.value){
            return false
        }
        return employee.value.rights.includes(right)
    }

    async function askManager(pin:string,right:Right){
        try{
            const result=await useApi().login(pin)
            if(result.employee.id===(employee.value&&employee.value.id)){
                return false
            }
            return result.employee.rights.includes(right)
        }catch(error){
            return false
        }
    }

    return {employee,token,login,logout,can,askManager}
})
