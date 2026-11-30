<script setup lang="ts">
type Tab='stock'|'docs'|'products'|'recipes'|'suppliers'|'movement'

const auth=useAuthStore()
const warehouse=useWarehouseStore()
const tab=ref<Tab>('stock')
const error=ref('')
const tabs:{key:Tab,name:string}[]=[{key:'stock',name:'Остатки'},{key:'docs',name:'Документы'},{key:'products',name:'Товары'},{key:'recipes',name:'Техкарты'},{key:'suppliers',name:'Поставщики'},{key:'movement',name:'Движение товара'}]
const captions:Record<Tab,string>={stock:'Остатки товаров',docs:'Накладные',products:'Товары',recipes:'Калькуляционные карты',suppliers:'Корреспонденты — поставщики',movement:'Движение товара'}
const isStorekeeper=computed(()=>auth.employee!==null&&auth.employee.role==='storekeeper')

onMounted(async()=>{
    try{
        await warehouse.load()
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
})
</script>

<template>
    <section class="win flex-1 flex flex-col p-2 min-h-0">
        <div class="win-frame flex-1">
            <div class="win-caption">
                <img src="/favicon.svg" alt="">
                <h1 class="win-caption__text">Склад · {{captions[tab]}}</h1>
                <span v-if="warehouse.loading" role="status">Загрузка…</span>
                <span class="win-cap-btn" aria-hidden="true">_</span>
                <span class="win-cap-btn" aria-hidden="true">□</span>
                <button v-if="!isStorekeeper" type="button" class="win-cap-btn win-cap-btn--close" aria-label="В меню" title="В меню" @click="navigateTo('/')">✕</button>
            </div>
            <div class="win-tabs" role="tablist" aria-label="Разделы склада">
                <button v-for="item in tabs" :key="item.key" type="button" role="tab" class="win-tab" :aria-selected="tab===item.key" @click="tab=item.key">{{item.name}}</button>
            </div>
            <p v-if="error" role="alert" class="win-hint win-hint--err font-bold">{{error}}</p>
            <div class="flex-1 flex flex-col min-h-0 p-1 bg-white">
                <WarehouseStock v-if="tab==='stock'" class="flex-1 min-h-0"/>
                <WarehouseDocs v-else-if="tab==='docs'" class="flex-1 min-h-0"/>
                <WarehouseProducts v-else-if="tab==='products'" class="flex-1 min-h-0"/>
                <WarehouseRecipes v-else-if="tab==='recipes'" class="flex-1 min-h-0"/>
                <WarehouseSuppliers v-else-if="tab==='suppliers'" class="flex-1 min-h-0"/>
                <WarehouseMovement v-else class="flex-1 min-h-0"/>
            </div>
            <p class="win-hint">{{captions[tab]}}:: {{isStorekeeper?'Кладовщик':'Склад ресторана'}}</p>
        </div>
    </section>
</template>
