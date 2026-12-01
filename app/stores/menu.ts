import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Category,Dish,ModifierGroup,StopItem} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

const letters:Record<string,string>={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'y',ь:'',э:'e',ю:'u',я:'ya'}

function toLatin(text:string){
    let result=''
    for(const char of text){
        const mapped=letters[char]
        if(mapped===undefined){
            result+=char
        }else{
            result+=mapped
        }
    }
    return result.replace(/c/g,'k').replace(/x/g,'ks').replace(/[^a-z0-9]/g,'')
}

export const useMenuStore=defineStore('menu',()=>{
    const categories=ref<Category[]>([])
    const dishes=ref<Dish[]>([])
    const modifierGroups=ref<ModifierGroup[]>([])
    const stopList=ref<StopItem[]>([])
    const loaded=ref(false)

    async function load(){
        const result=await useApi().getMenu()
        categories.value=result.categories.slice().sort((a,b)=>a.order-b.order)
        dishes.value=result.dishes
        modifierGroups.value=result.modifierGroups
        loaded.value=true
    }

    async function loadStopList(){
        stopList.value=await useApi().getStopList()
    }

    const activeDishes=computed(()=>dishes.value.filter(item=>item.active!==false))

    function dishesOf(categoryId:number){
        return activeDishes.value.filter(item=>item.categoryId===categoryId)
    }

    function allDishesOf(categoryId:number){
        return dishes.value.filter(item=>item.categoryId===categoryId)
    }

    function childrenOf(parentId:number|null){
        return categories.value.filter(item=>item.parentId===parentId)
    }

    function search(text:string){
        const query=text.trim().toLowerCase()
        if(!query){
            return []
        }
        const latin=toLatin(query)
        return activeDishes.value.filter(item=>{
            const name=item.name.toLowerCase()
            return name.includes(query)||toLatin(name).includes(latin)
        })
    }

    function dishById(id:number){
        return dishes.value.find(item=>item.id===id)
    }

    function groupsOf(dishId:number){
        const dish=dishById(dishId)
        if(!dish){
            return []
        }
        return modifierGroups.value.filter(item=>dish.modifierGroupIds.includes(item.id))
    }

    function hasModifiers(dishId:number){
        return groupsOf(dishId).length>0
    }

    function applyStop(item:StopItem){
        const dish=dishById(item.dishId)
        if(dish){
            dish.stop=item.stop
            dish.remaining=item.remaining
        }
    }

    async function setStop(dishId:number,stop:boolean,remaining:number|null){
        const item=await useApi().setStop(dishId,{stop,remaining})
        applyStop(item)
        await loadStopList()
        return item
    }

    function stopDish(dishId:number){
        return setStop(dishId,true,null)
    }

    function setRemaining(dishId:number,remaining:number){
        return setStop(dishId,remaining<=0,remaining)
    }

    function clearStop(dishId:number){
        return setStop(dishId,false,null)
    }

    function remainingOf(dishId:number){
        const dish=dishById(dishId)
        if(!dish){
            return null
        }
        return dish.remaining
    }

    onChange(event=>{
        if(!loaded.value){
            return
        }
        if(event.type==='stoplist'){
            load()
            loadStopList()
        }
        if(event.type==='refs'&&(event.kind==='categories'||event.kind==='dishes'||event.kind==='modifierGroups')){
            load()
        }
    })

    return {categories,dishes,modifierGroups,stopList,activeDishes,load,loadStopList,dishesOf,allDishesOf,childrenOf,search,dishById,groupsOf,hasModifiers,setStop,stopDish,setRemaining,clearStop,remainingOf}
})
