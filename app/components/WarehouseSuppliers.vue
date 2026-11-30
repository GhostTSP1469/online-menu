<script setup lang="ts">
const auth=useAuthStore()
const warehouse=useWarehouseStore()
const error=ref('')
const busy=ref(false)
const name=ref('')
const phone=ref('')
const inn=ref('')
const canEdit=computed(()=>auth.can('warehouse.edit'))

async function add(){
    error.value=''
    busy.value=true
    try{
        await warehouse.addSupplier({name:name.value.trim(),phone:phone.value.trim(),inn:inn.value.trim()})
        name.value=''
        phone.value=''
        inn.value=''
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}
</script>

<template>
    <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2 min-h-0">
        <section class="rc-panel flex flex-col min-h-0" aria-label="Поставщики">
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Поставщик</th><th>Телефон</th><th>ИНН</th></tr></thead>
                    <tbody>
                        <tr v-if="warehouse.suppliers.length===0"><td colspan="3" class="text-text-muted">Поставщиков нет</td></tr>
                        <tr v-for="item in warehouse.suppliers" :key="item.id"><td>{{item.name}}</td><td class="tabular-nums">{{item.phone}}</td><td class="tabular-nums">{{item.inn}}</td></tr>
                    </tbody>
                </table>
            </div>
        </section>
        <form v-if="canEdit" class="rc-panel flex flex-col gap-2 p-3 self-start" @submit.prevent="add">
            <h2 class="rc-eyebrow">Новый поставщик</h2>
            <label class="flex flex-col gap-1"><span class="rc-eyebrow">Название</span><input v-model="name" type="text" maxlength="60" class="rc-input" aria-label="Название поставщика"></label>
            <label class="flex flex-col gap-1"><span class="rc-eyebrow">Телефон</span><input v-model="phone" type="tel" class="rc-input"></label>
            <label class="flex flex-col gap-1"><span class="rc-eyebrow">ИНН</span><input v-model="inn" type="text" inputmode="numeric" class="rc-input"></label>
            <p v-if="error" role="alert" class="win-bad font-semibold">{{error}}</p>
            <AppButton type="submit" class="rc-btn--go" :disabled="busy">Добавить поставщика</AppButton>
        </form>
    </div>
</template>
