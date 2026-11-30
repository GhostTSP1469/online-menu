<script setup lang="ts">
import type {ModifierGroup} from '~/types'

const props=defineProps<{open:boolean,dishId:number|null,initial?:number[],saveLabel?:string,seat?:string}>()
const emit=defineEmits<{close:[],save:[ids:number[]]}>()
const menu=useMenuStore()
const chosen=ref<number[]>([])
const groupIndex=ref(0)
const content=ref(false)

const dish=computed(()=>{
    if(props.dishId===null){
        return null
    }
    const found=menu.dishById(props.dishId)
    if(found){
        return found
    }
    return null
})
const groups=computed(()=>{
    if(props.dishId===null){
        return []
    }
    return menu.groupsOf(props.dishId)
})
const group=computed(()=>{
    const found=groups.value[groupIndex.value]
    if(found){
        return found
    }
    return null
})
const title=computed(()=>{
    if(dish.value){
        return dish.value.name
    }
    return 'Модификаторы'
})
const price=computed(()=>{
    let sum=0
    if(dish.value){
        sum=dish.value.price
    }
    for(const item of groups.value){
        for(const modifier of item.modifiers){
            if(chosen.value.includes(modifier.id)){
                sum+=modifier.price
            }
        }
    }
    return sum
})
const buttonLabel=computed(()=>{
    if(props.saveLabel){
        return props.saveLabel
    }
    return 'Добавить'
})
const editing=computed(()=>buttonLabel.value!=='Добавить')
const valid=computed(()=>groups.value.every((item)=>countOf(item)>=item.min&&countOf(item)<=item.max))
const groupCells=computed(()=>{
    const list:(ModifierGroup|null)[]=groups.value.slice()
    while(list.length<12){
        list.push(null)
    }
    return list
})
const chosenList=computed(()=>{
    const list:{id:number,name:string,group:ModifierGroup}[]=[]
    for(const item of groups.value){
        for(const modifier of item.modifiers){
            if(chosen.value.includes(modifier.id)){
                list.push({id:modifier.id,name:modifier.name,group:item})
            }
        }
    }
    return list
})

watch(()=>props.open,(open)=>{
    if(open){
        chosen.value=[]
        groupIndex.value=0
        content.value=false
        if(props.initial){
            chosen.value=props.initial.slice()
        }
        const index=groups.value.findIndex((item)=>countOf(item)<item.min)
        if(index>=0){
            groupIndex.value=index
        }
    }
})

function countOf(item:ModifierGroup){
    return item.modifiers.filter((modifier)=>chosen.value.includes(modifier.id)).length
}

function toggle(item:ModifierGroup,id:number){
    if(chosen.value.includes(id)){
        chosen.value=chosen.value.filter((one)=>one!==id)
        return
    }
    if(item.max===1){
        const others=item.modifiers.map((modifier)=>modifier.id)
        chosen.value=chosen.value.filter((one)=>!others.includes(one))
        chosen.value.push(id)
        return
    }
    if(countOf(item)<item.max){
        chosen.value.push(id)
    }
}

function nextGroup(){
    if(groups.value.length===0){
        return
    }
    groupIndex.value=(groupIndex.value+1)%groups.value.length
    content.value=false
}

function pickGroup(index:number){
    groupIndex.value=index
    content.value=false
}

function clearGroup(){
    if(!group.value){
        return
    }
    const ids=group.value.modifiers.map((modifier)=>modifier.id)
    chosen.value=chosen.value.filter((one)=>!ids.includes(one))
}

function save(){
    if(!valid.value){
        return
    }
    emit('save',chosen.value.slice())
}

function money(value:number){
    return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(value)+' с'
}
</script>

<template>
    <section v-if="open" class="rk-span" :aria-label="'Модификаторы: '+title">
        <div v-if="content" class="rc-menu outline-2 outline-black -outline-offset-2 p-1.5" aria-label="Содержание">
            <button v-for="item in chosenList" :key="item.id" type="button" class="rk-key rk-key--sand rk-key--sm" :aria-label="'Убрать '+item.name" @click="toggle(item.group,item.id)">{{item.name}} x1</button>
        </div>
        <div v-else class="rc-menu" :aria-label="group?group.name:'Модификаторы'">
            <template v-if="group">
                <button v-for="modifier in group.modifiers" :key="modifier.id" type="button" class="rk-key flex-col gap-1" :class="[modifier.name.length>14?'rk-key--sm':'',chosen.includes(modifier.id)?'rk-key--frame':'']" :aria-pressed="chosen.includes(modifier.id)" :aria-label="modifier.name" @click="toggle(group,modifier.id)">
                    <span>{{modifier.name}}</span>
                    <span v-if="modifier.price>0" class="text-sm">+{{money(modifier.price)}}</span>
                </button>
            </template>
        </div>
        <div class="rk-col">
            <div class="rk-side__top">
                <span class="rk-key">{{seat||'не выбрано'}}</span>
                <span class="rk-key"></span>
            </div>
            <div v-if="content" class="rk-info rk-info--title text-lg">Выберите элемент, чтобы удалить его.</div>
            <div v-else-if="group" class="rk-info rk-info--title">
                <span>{{group.name}}</span>
                <span>Минимум: {{group.min}}</span>
                <span>Выбрано: {{countOf(group)}}</span>
                <span class="text-sm">Цена: {{money(price)}}</span>
            </div>
            <div v-else class="rk-info"></div>
            <div class="rk-fn rk-fn--mod" role="group" aria-label="Группы модификаторов">
                <template v-for="(item,index) in groupCells" :key="index">
                    <button v-if="item" type="button" class="rk-key rk-key--mod" :class="index===groupIndex&&!content?'rk-key--frame':''" :aria-pressed="index===groupIndex" @click="pickGroup(index)">{{item.name}}<template v-if="countOf(item)<item.min">*</template></button>
                    <span v-else class="rk-empty" aria-hidden="true"></span>
                </template>
                <span class="rk-key rk-key--num rk-key--off" aria-hidden="true">0</span>
                <span class="rk-key rk-key--num rk-key--off" aria-hidden="true">.</span>
                <span class="rk-key rk-key--num rk-key--off" aria-hidden="true">Удл</span>
            </div>
            <div class="rk-fn">
                <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="groups.length<2" @click="nextGroup">Следующая группа</button>
                <button type="button" class="rk-key rk-key--stop rk-key--xs" :disabled="!group||countOf(group)===0" @click="clearGroup">Очистить группу</button>
                <button v-if="!editing" type="button" class="rk-key rk-key--stop rk-key--xs" @click="emit('close')">Удалить блюдо</button>
                <span v-else></span>
                <button type="button" class="rk-key rk-key--func rk-key--xs" :class="content?'rk-key--frame':''" :aria-pressed="content" :disabled="chosenList.length===0&&!content" @click="content=!content">Содержание</button>
            </div>
            <div class="rk-yesno">
                <button type="button" class="rk-key rk-key--go" :aria-label="buttonLabel" :disabled="!valid" @click="save">✔</button>
                <button type="button" class="rk-key rk-key--stop rk-key--go" aria-label="Отмена" @click="emit('close')">✖</button>
            </div>
            <p class="rk-hint">Режим модификатора: {{title}}</p>
        </div>
    </section>
</template>
