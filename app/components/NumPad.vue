<script setup lang="ts">
const props=withDefaults(defineProps<{maxLength?:number,allowDot?:boolean,okLabel?:string,showOk?:boolean,rk?:boolean}>(),{maxLength:10,allowDot:false,okLabel:'ОК',showOk:true,rk:false})
const model=defineModel<string>({default:''})
const emit=defineEmits<{digit:[value:string],erase:[wasEmpty:boolean],ok:[]}>()
const keys=['1','2','3','4','5','6','7','8','9']
const rkKeys=['7','8','9','4','5','6','1','2','3']

function press(key:string){
    if(model.value.length>=props.maxLength){
        return
    }
    if(key==='.'){
        if(!props.allowDot||model.value.includes('.')){
            return
        }
        if(model.value===''){
            model.value='0'
        }
    }
    model.value=model.value+key
    emit('digit',key)
}

function erase(){
    const wasEmpty=model.value===''
    model.value=model.value.slice(0,-1)
    emit('erase',wasEmpty)
}
</script>

<template>
    <div v-if="rk" class="rk-numpad">
        <button v-for="key in rkKeys" :key="key" type="button" class="rk-key rk-key--num" @click="press(key)">{{key}}</button>
        <button type="button" class="rk-key rk-key--num" @click="press('0')">0</button>
        <button type="button" class="rk-key rk-key--num" aria-label="Запятая" :disabled="!allowDot" @click="press('.')">.</button>
        <button type="button" class="rk-key rk-key--num" aria-label="Удл" @click="erase">Удл</button>
    </div>
    <div v-else class="rc-numpad grid grid-cols-3 gap-2">
        <button v-for="key in keys" :key="key" type="button" class="rc-numpad__key min-h-14 text-2xl" @click="press(key)">{{key}}</button>
        <button v-if="allowDot" type="button" class="rc-numpad__key min-h-14 text-2xl" aria-label="Запятая" @click="press('.')">,</button>
        <button v-else type="button" class="rc-numpad__key min-h-14 text-2xl" aria-label="Стереть" @click="erase">⌫</button>
        <button type="button" class="rc-numpad__key min-h-14 text-2xl" @click="press('0')">0</button>
        <button v-if="allowDot" type="button" class="rc-numpad__key min-h-14 text-2xl" aria-label="Стереть" @click="erase">⌫</button>
        <button v-else-if="showOk" type="button" class="rc-numpad__key rc-btn--primary min-h-14 text-xl" @click="emit('ok')">{{okLabel}}</button>
    </div>
</template>
