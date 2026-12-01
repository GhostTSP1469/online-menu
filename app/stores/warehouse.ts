import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Product,Warehouse,Supplier,Recipe,RecipeItem,StockDoc,StockDocKind,StockBalance,LowStockItem,MovementReport,PeriodQuery} from '~/types'
import type {StockDocInput,ProductInput,SupplierInput} from '~/types/api'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'
import {periodOf} from '~/stores/manager'

export const docKindNames:Record<StockDocKind,string>={
    receipt:'Приходная накладная',
    expense_invoice:'Расходная накладная',
    transfer:'Внутреннее перемещение',
    inventory:'Сличительная ведомость',
    writeoff:'Списание товара',
    supplier_return:'Возврат поставщику',
    supplier_order:'Заказ поставщику',
    processing:'Акт переработки',
    refund:'Возврат продажи',
    sale:'Списание продаж'
}

export const docStatusNames:Record<string,string>={
    draft:'Неактивен',
    posted:'Активен'
}

export const writeoffReasons:string[]=['Порча','Истёк срок','Бой','Проработка','Питание персонала','Прочее']

export const useWarehouseStore=defineStore('warehouse',()=>{
    const products=ref<Product[]>([])
    const warehouses=ref<Warehouse[]>([])
    const suppliers=ref<Supplier[]>([])
    const recipes=ref<Recipe[]>([])
    const stock=ref<StockBalance[]>([])
    const stockWarehouseId=ref<number|null>(1)
    const lowStock=ref<LowStockItem[]>([])
    const negativeStock=computed(()=>stock.value.filter(item=>item.qty<0))
    const docs=ref<StockDoc[]>([])
    const docsPeriod=ref<PeriodQuery>(periodOf('month'))
    const docsKind=ref<StockDocKind|null>(null)
    const currentDoc=ref<StockDoc|null>(null)
    const movement=ref<MovementReport|null>(null)
    const loaded=ref(false)
    const loading=ref(false)

    const stockValue=computed(()=>{
        let sum=0
        for(const item of stock.value){
            if(item.qty>0){
                sum+=item.amount
            }
        }
        return Math.round(sum*100)/100
    })

    function productOf(id:number){
        const found=products.value.find(item=>item.id===id)
        if(found){
            return found
        }
        return null
    }

    function productName(id:number){
        const found=productOf(id)
        if(found){
            return found.name
        }
        return String(id)
    }

    function warehouseName(id:number|null){
        if(id===null){
            return 'Все склады'
        }
        const found=warehouses.value.find(item=>item.id===id)
        if(found){
            return found.name
        }
        return String(id)
    }

    function supplierName(id:number|null){
        if(id===null){
            return ''
        }
        const found=suppliers.value.find(item=>item.id===id)
        if(found){
            return found.name
        }
        return String(id)
    }

    function recipeOf(dishId:number){
        const found=recipes.value.find(item=>item.dishId===dishId)
        if(found){
            return found
        }
        return null
    }

    function recipeCost(dishId:number){
        const recipe=recipeOf(dishId)
        if(!recipe){
            return 0
        }
        let sum=0
        for(const item of recipe.items){
            const product=productOf(item.productId)
            if(product){
                sum+=item.qty*product.cost
            }
        }
        return Math.round(sum*100)/100
    }

    function balanceOf(productId:number){
        const found=stock.value.find(item=>item.productId===productId)
        if(found){
            return found.qty
        }
        return 0
    }

    async function loadRefs(){
        const api=useApi()
        warehouses.value=await api.getWarehouses()
        products.value=await api.getProducts()
        suppliers.value=await api.getSuppliers()
        recipes.value=await api.getRecipes()
    }

    async function loadStock(warehouseId?:number|null){
        if(warehouseId!==undefined){
            stockWarehouseId.value=warehouseId
        }
        stock.value=await useApi().getStock(stockWarehouseId.value)
    }

    async function loadLowStock(){
        lowStock.value=await useApi().getLowStock()
    }

    async function loadDocs(query?:PeriodQuery,kind?:StockDocKind|null){
        if(query){
            docsPeriod.value=query
        }
        if(kind!==undefined){
            docsKind.value=kind
        }
        const request:{from:string,to:string,kind?:StockDocKind}={from:docsPeriod.value.from,to:docsPeriod.value.to}
        if(docsKind.value){
            request.kind=docsKind.value
        }
        docs.value=await useApi().getStockDocs(request)
    }

    async function load(){
        loading.value=true
        try{
            await loadRefs()
            await loadStock()
            await loadLowStock()
            await loadDocs()
            loaded.value=true
        }finally{
            loading.value=false
        }
    }

    async function refresh(){
        await loadStock()
        await loadLowStock()
        await loadDocs()
        if(currentDoc.value){
            currentDoc.value=await useApi().getStockDoc(currentDoc.value.id)
        }
    }

    async function openDoc(id:number){
        currentDoc.value=await useApi().getStockDoc(id)
        return currentDoc.value
    }

    async function createDoc(data:StockDocInput,post?:boolean){
        let doc=await useApi().createStockDoc(data)
        if(post){
            doc=await useApi().postStockDoc(doc.id)
        }
        currentDoc.value=doc
        await refresh()
        return doc
    }

    async function updateDoc(id:number,data:StockDocInput){
        currentDoc.value=await useApi().updateStockDoc(id,data)
        await refresh()
        return currentDoc.value
    }

    async function removeDoc(id:number){
        await useApi().deleteStockDoc(id)
        if(currentDoc.value&&currentDoc.value.id===id){
            currentDoc.value=null
        }
        await refresh()
    }

    async function postDoc(id:number){
        currentDoc.value=await useApi().postStockDoc(id)
        await refresh()
        return currentDoc.value
    }

    async function deactivateDoc(id:number){
        return unpostDoc(id)
    }

    async function unpostDoc(id:number){
        currentDoc.value=await useApi().unpostStockDoc(id)
        await refresh()
        return currentDoc.value
    }

    async function addProduct(data:ProductInput){
        const product=await useApi().createProduct(data)
        products.value=await useApi().getProducts()
        await loadStock()
        return product
    }

    async function editProduct(id:number,data:Partial<ProductInput>){
        const product=await useApi().updateProduct(id,data)
        products.value=await useApi().getProducts()
        await loadStock()
        await loadLowStock()
        return product
    }

    async function addSupplier(data:SupplierInput){
        const supplier=await useApi().createSupplier(data)
        suppliers.value=await useApi().getSuppliers()
        return supplier
    }

    async function saveRecipe(dishId:number,items:RecipeItem[]){
        const recipe=await useApi().saveRecipe(dishId,items)
        recipes.value=await useApi().getRecipes()
        return recipe
    }

    async function loadMovement(productId:number,query:PeriodQuery,warehouseId?:number|null){
        let target:number|null=null
        if(warehouseId!==undefined){
            target=warehouseId
        }
        movement.value=await useApi().getMovementReport({productId,from:query.from,to:query.to,warehouseId:target})
        return movement.value
    }

    onChange(event=>{
        if(event.type==='stock'&&loaded.value){
            refresh()
        }
    })

    return {products,warehouses,suppliers,recipes,stock,stockWarehouseId,lowStock,negativeStock,docs,docsPeriod,docsKind,currentDoc,movement,loading,stockValue,productOf,productName,warehouseName,supplierName,recipeOf,recipeCost,balanceOf,load,loadRefs,loadStock,loadLowStock,loadDocs,openDoc,createDoc,updateDoc,removeDoc,postDoc,unpostDoc,deactivateDoc,addProduct,editProduct,addSupplier,saveRecipe,loadMovement}
})
