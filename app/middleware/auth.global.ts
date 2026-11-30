import {useAuthStore} from '~/stores/auth'

function inside(path:string,base:string){
    return path===base||path.startsWith(base+'/')
}

export default defineNuxtRouteMiddleware(to=>{
    if(to.path==='/login'){
        return
    }
    const auth=useAuthStore()
    if(!auth.employee){
        return navigateTo('/login')
    }
    if(auth.employee.role==='cook'&&to.path!=='/kitchen'){
        return navigateTo('/kitchen')
    }
    if(auth.employee.role==='courier'&&!inside(to.path,'/courier')){
        return navigateTo('/courier')
    }
    if(auth.employee.role==='storekeeper'&&!inside(to.path,'/warehouse')){
        return navigateTo('/warehouse')
    }
})
