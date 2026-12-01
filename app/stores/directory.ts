import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {StaffMember,RoleRef,Role,Right,KitchenStation,RefKind} from '~/types'
import type {EmployeeInput,RefInputs,RefItems} from '~/types/api'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'
import {useMenuStore} from './menu'
import {useHallStore} from './hall'
import {useRefStore} from './ref'
import {useDeliveryStore} from './delivery'

export const rightNames:Record<Right,string>={
    'order.create':'Создавать заказы',
    'order.any':'Чужие заказы',
    'line.delete':'Удалять блюда',
    'line.deletePrinted':'Удалять напечатанные блюда',
    'precheck.print':'Печатать пречек',
    'precheck.cancel':'Отменять пречек',
    'pay':'Принимать оплату',
    'kitchen':'Кухня',
    'reports':'Отчёты',
    'shift':'Смена',
    'shift.manage':'Открывать смену',
    'discount.apply':'Скидки',
    'order.split':'Разделять заказ',
    'order.move':'Переносить заказ',
    'expenses':'Расходы',
    'warehouse.view':'Склад: просмотр',
    'warehouse.edit':'Склад: изменение',
    'delivery.manage':'Доставка: оператор',
    'delivery.courier':'Доставка: курьер',
    'shift.closeGeneral':'Закрывать общую смену',
    'shift.closeCash':'Закрывать кассовую смену',
    'shift.closeWithOpen':'Закрывать смену с открытыми заказами',
    'markup.apply':'Наценки',
    'refs.edit':'Справочники',
    'stoplist.edit':'Стоп-лист',
    'order.void':'Аннулировать чек'
}

export const allRights=Object.keys(rightNames) as Right[]

export const refTitles:Record<RefKind|'employees'|'roles',string>={
    employees:'Сотрудники',
    roles:'Роли',
    categories:'Категории меню',
    dishes:'Блюда',
    modifierGroups:'Схемы модификаторов',
    halls:'Залы',
    tables:'Столы',
    deleteReasons:'Причины удаления',
    payTypes:'Типы оплат',
    discounts:'Скидки',
    markups:'Наценки',
    deliveryZones:'Зоны доставки',
    printers:'Принтеры',
    taxes:'Налоги'
}

export const useDirectoryStore=defineStore('directory',()=>{
    const staff=ref<StaffMember[]>([])
    const roles=ref<RoleRef[]>([])
    const stations=ref<KitchenStation[]>([])
    const loaded=ref(false)
    const saving=ref(false)

    async function loadStaff(){
        staff.value=await useApi().getStaff()
    }

    async function loadRoles(){
        roles.value=await useApi().getRoles()
    }

    async function loadStations(){
        stations.value=await useApi().getKitchenStations()
    }

    async function reloadOthers(kind:RefKind){
        if(kind==='categories'||kind==='dishes'||kind==='modifierGroups'){
            await useMenuStore().load()
        }
        if(kind==='halls'||kind==='tables'){
            await useHallStore().load()
        }
        if(kind==='deleteReasons'||kind==='payTypes'||kind==='discounts'||kind==='markups'){
            await useRefStore().load()
        }
        if(kind==='deliveryZones'){
            await useDeliveryStore().loadRefs()
        }
    }

    async function load(){
        await loadStations()
        await loadRoles()
        await loadStaff()
        await useMenuStore().load()
        await useHallStore().load()
        await useRefStore().load()
        await useDeliveryStore().loadRefs()
        loaded.value=true
    }

    async function run<T>(task:()=>Promise<T>){
        saving.value=true
        try{
            return await task()
        }finally{
            saving.value=false
        }
    }

    function saveEmployee(id:number|null,data:Partial<EmployeeInput>){
        return run(async()=>{
            let result:StaffMember
            if(id===null){
                result=await useApi().createEmployee(data as EmployeeInput)
            }else{
                result=await useApi().updateEmployee(id,data)
            }
            await loadStaff()
            return result
        })
    }

    function setEmployeeActive(id:number,active:boolean){
        return saveEmployee(id,{active})
    }

    function saveRole(id:Role,rights:Right[]){
        return run(async()=>{
            const result=await useApi().updateRole(id,rights)
            await loadRoles()
            await loadStaff()
            return result
        })
    }

    function roleName(id:Role){
        const found=roles.value.find(item=>item.id===id)
        if(found){
            return found.name
        }
        return id
    }

    function stationName(id:number|null){
        const found=stations.value.find(item=>item.id===id)
        if(found){
            return found.name
        }
        return ''
    }

    function saveRef<K extends RefKind>(kind:K,id:number|null,data:Partial<RefInputs[K]>){
        return run(async()=>{
            let result:RefItems[K]
            if(id===null){
                result=await useApi().createRef(kind,data as RefInputs[K])
            }else{
                result=await useApi().updateRef(kind,id,data)
            }
            await reloadOthers(kind)
            return result
        })
    }

    function removeRef(kind:RefKind,id:number){
        return run(async()=>{
            await useApi().deleteRef(kind,id)
            await reloadOthers(kind)
        })
    }

    onChange(event=>{
        if(event.type!=='refs'||!loaded.value){
            return
        }
        if(event.kind==='employees'){
            loadStaff()
        }
        if(event.kind==='roles'){
            loadRoles()
            loadStaff()
        }
    })

    return {staff,roles,stations,loaded,saving,load,loadStaff,loadRoles,loadStations,saveEmployee,setEmployeeActive,saveRole,roleName,stationName,saveRef,removeRef}
})
