<script setup lang="ts">
import type {Right} from '~/types'

const props=defineProps<{open:boolean,right:Right}>()
const emit=defineEmits<{close:[],approved:[pin:string]}>()
const auth=useAuthStore()
const pin=ref('')
const error=ref('')
const busy=ref(false)

watch(()=>props.open,(open)=>{
    if(open){
        pin.value=''
        error.value=''
    }
})

async function check(){
    if(pin.value.length<4||busy.value){
        return
    }
    busy.value=true
    const code=pin.value
    const ok=await auth.askManager(code,props.right)
    busy.value=false
    pin.value=''
    if(ok){
        emit('approved',code)
    }else{
        error.value='Нет прав или неверный код'
    }
}
</script>

<template>
    <BaseDialog :open="open" title="Нужно подтверждение менеджера" @close="emit('close')">
        <div class="flex justify-center gap-3" role="status" :aria-label="'Введено цифр: '+pin.length">
            <span v-for="index in 4" :key="index" class="rc-pin" :class="index<=pin.length?'rc-tile--selected':''"></span>
        </div>
        <p class="min-h-6 text-center rc-dialog__error font-semibold" role="alert">{{error}}</p>
        <NumPad v-model="pin" rk :max-length="4"/>
        <template #actions>
            <AppButton variant="primary" :disabled="pin.length<4||busy" @click="check">Подтвердить</AppButton>
            <AppButton @click="emit('close')">Отмена</AppButton>
        </template>
    </BaseDialog>
</template>
