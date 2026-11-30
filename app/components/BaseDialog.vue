<script setup lang="ts">
const props=withDefaults(defineProps<{open:boolean,title:string,warning?:boolean}>(),{warning:false})
const emit=defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement|null>(null)
const titleId=useId()

function sync(){
    const element=dialog.value
    if(!element){
        return
    }
    if(props.open&&!element.open){
        element.showModal()
    }
    if(!props.open&&element.open){
        element.close()
    }
}

function onCancel(event:Event){
    event.preventDefault()
    emit('close')
}

function onBackdrop(event:MouseEvent){
    if(event.target===dialog.value){
        emit('close')
    }
}

watch(()=>props.open,async()=>{
    await nextTick()
    sync()
})
onMounted(sync)
</script>

<template>
    <dialog ref="dialog" class="rc-dialog p-0" aria-modal="true" :aria-labelledby="titleId" @cancel="onCancel" @click="onBackdrop">
        <div v-if="open" class="flex flex-col min-w-80 max-w-2xl">
            <div class="rc-dialog__bar">
                <h2 :id="titleId" :class="warning?'pl-20':''">{{title}}</h2>
                <button type="button" class="rc-btn min-h-10 min-w-11 px-0" aria-label="Закрыть" @click="emit('close')">✕</button>
            </div>
            <div class="rc-dialog__body">
                <div v-if="warning" class="flex items-center gap-4">
                    <span class="rc-dialog__warn" aria-hidden="true">!</span>
                    <div class="flex flex-col gap-2 text-base"><slot/></div>
                </div>
                <slot v-else/>
                <div v-if="$slots.actions" class="flex justify-end gap-6 pt-4">
                    <slot name="actions"/>
                </div>
            </div>
        </div>
    </dialog>
</template>
