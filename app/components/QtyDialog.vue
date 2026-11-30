<script setup lang="ts">
const props=withDefaults(defineProps<{open:boolean,qty:number,name:string,weight?:boolean}>(),{weight:false})
const emit=defineEmits<{close:[],save:[qty:number]}>()
const value=ref('')

watch(()=>props.open,(open)=>{
    if(open){
        value.value=String(props.qty)
        if(props.weight&&props.qty===1){
            value.value=''
        }
    }
})

function save(){
    const qty=Math.round(Number(value.value)*1000)/1000
    if(!(qty>0)){
        return
    }
    if(!props.weight&&qty<1){
        return
    }
    emit('save',qty)
}
</script>

<template>
    <BaseDialog :open="open" :title="'Количество: '+name" @close="emit('close')">
        <output class="rc-display justify-end gap-2" aria-live="polite">{{(value||'0').replace('.',',')}}<span v-if="weight" class="text-lg">кг</span></output>
        <NumPad v-model="value" rk :allow-dot="weight" :max-length="weight?6:3"/>
        <template #actions>
            <AppButton variant="primary" @click="save">Готово</AppButton>
            <AppButton @click="emit('close')">Отмена</AppButton>
        </template>
    </BaseDialog>
</template>
