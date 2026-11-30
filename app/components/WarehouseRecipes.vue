<script setup lang="ts">
type FormItem={productId:number,qty:string}

const auth=useAuthStore()
const warehouse=useWarehouseStore()
const menu=useMenuStore()
const error=ref('')
const notice=ref('')
const busy=ref(false)
const dishId=ref<number|null>(null)
const items=ref<FormItem[]>([])
const pickId=ref<number|null>(null)
const canEdit=computed(()=>auth.can('warehouse.edit'))

const dish=computed(()=>menu.dishes.find((item)=>item.id===dishId.value))
const freeProducts=computed(()=>warehouse.products.filter((item)=>!items.value.some((line)=>line.productId===item.id)))
const cost=computed(()=>{
    let sum=0
    for(const line of items.value){
        const product=warehouse.productOf(line.productId)
        if(product){
            sum+=Number(line.qty)*product.cost
        }
    }
    return Math.round(sum*100)/100
})

function lineCost(line:FormItem){
    const product=warehouse.productOf(line.productId)
    if(!product){
        return 0
    }
    return Number(line.qty)*product.cost
}

function unitOf(id:number){
    const product=warehouse.productOf(id)
    if(product){
        return product.unit
    }
    return ''
}

function choose(id:number){
    dishId.value=id
    notice.value=''
    error.value=''
    const recipe=warehouse.recipeOf(id)
    if(recipe){
        items.value=recipe.items.map((item)=>({productId:item.productId,qty:String(item.qty)}))
    }else{
        items.value=[]
    }
}

function add(){
    if(pickId.value===null){
        return
    }
    items.value.push({productId:pickId.value,qty:''})
    pickId.value=null
}

async function save(){
    if(dishId.value===null){
        return
    }
    const id=dishId.value
    error.value=''
    notice.value=''
    busy.value=true
    try{
        await warehouse.saveRecipe(id,items.value.map((item)=>({productId:item.productId,qty:Number(item.qty)})))
        notice.value='Техкарта сохранена'
    }catch(caught){
        if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

onMounted(async()=>{
    await menu.load()
})
</script>

<template>
    <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2 min-h-0">
        <section class="rc-panel flex flex-col min-h-0" aria-label="Блюда">
            <div class="overflow-auto min-h-0 flex-1">
                <table class="rc-grid-table">
                    <thead><tr><th>Блюдо</th><th class="text-right">Цена</th><th class="text-right">Себест.</th></tr></thead>
                    <tbody>
                        <tr v-for="item in menu.dishes" :key="item.id" class="cursor-pointer" :class="dishId===item.id?'win-row--sel':''" tabindex="0" @click="choose(item.id)" @keydown.enter="choose(item.id)">
                            <td>{{item.name}}<span v-if="!warehouse.recipeOf(item.id)" class="text-text-muted text-sm"> · нет техкарты</span></td>
                            <td class="text-right"><AppMoney :value="item.price"/></td>
                            <td class="text-right"><AppMoney :value="warehouse.recipeCost(item.id)"/></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <section class="rc-panel flex flex-col gap-2 p-3 min-h-0" aria-label="Техкарта">
            <p v-if="!dish" class="text-text-muted">Выберите блюдо</p>
            <template v-else>
                <h2 class="text-lg font-bold">Техкарта: {{dish.name}}</h2>
                <div class="overflow-auto min-h-0 flex-1">
                    <table class="rc-grid-table">
                        <thead><tr><th>Товар</th><th class="text-right">Норма</th><th>Ед.</th><th class="text-right">Стоимость</th><th><span class="sr-only">Убрать</span></th></tr></thead>
                        <tbody>
                            <tr v-if="items.length===0"><td colspan="5" class="text-text-muted">Состав пуст</td></tr>
                            <tr v-for="(line,index) in items" :key="line.productId">
                                <td>{{warehouse.productName(line.productId)}}</td>
                                <td class="text-right"><input v-model="line.qty" type="number" min="0" step="0.001" class="rc-input w-28 text-right" :disabled="!canEdit" :aria-label="'Норма '+warehouse.productName(line.productId)"></td>
                                <td>{{unitOf(line.productId)}}</td>
                                <td class="text-right"><AppMoney :value="lineCost(line)"/></td>
                                <td><AppButton v-if="canEdit" variant="danger" :aria-label="'Убрать '+warehouse.productName(line.productId)" @click="items.splice(index,1)">✕</AppButton></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-if="canEdit" class="flex gap-2">
                    <select v-model="pickId" class="rc-input flex-1" aria-label="Товар в техкарту">
                        <option :value="null">Выберите товар…</option>
                        <option v-for="item in freeProducts" :key="item.id" :value="item.id">{{item.name}} ({{item.unit}})</option>
                    </select>
                    <AppButton :disabled="pickId===null" @click="add">Добавить</AppButton>
                </div>
                <p v-if="error" role="alert" class="win-bad font-semibold">{{error}}</p>
                <p v-if="notice" role="status" class="font-semibold">{{notice}}</p>
                <div class="flex items-center gap-2">
                    <div class="rc-lcd px-3 py-1 mr-auto"><span class="text-sm">Себестоимость</span> <AppMoney :value="cost" class="text-xl font-bold"/></div>
                    <AppButton v-if="canEdit" class="rc-btn--go" :disabled="busy" @click="save">Сохранить техкарту</AppButton>
                </div>
            </template>
        </section>
    </div>
</template>
