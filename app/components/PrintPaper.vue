<script setup lang="ts">
const print=usePrintStore()
const refs=useRefStore()
const formatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})

const doc=computed(()=>print.paper)
const isVoid=computed(()=>doc.value!==null&&(doc.value.kind==='void'||doc.value.kind==='refund'))
const payments=computed(()=>{
    if(!doc.value||!doc.value.payments){
        return []
    }
    return doc.value.payments.filter(item=>item.amount>0)
})
const total=computed(()=>{
    if(!doc.value){
        return 0
    }
    return Math.abs(doc.value.amount)
})

function money(value:number){
    return moneyFormatter.format(value).replace(',','.')
}

function payName(id:number){
    const found=refs.payTypes.find(item=>item.id===id)
    if(found){
        return found.name
    }
    return 'Оплата'
}

onMounted(()=>{
    print.start()
})
</script>

<template>
    <div v-if="doc" class="pp-back" role="dialog" aria-label="Чек">
        <div class="pp-box">
            <p v-if="print.paperNote" class="pp-note" role="alert">{{print.paperNote}}. Чек сохранён и напечатается, когда принтер ответит.</p>
            <article class="pp-paper">
                <h2 class="pp-head">Набережная</h2>
                <p v-if="isVoid" class="pp-void">{{doc.kind==='refund'?'ВОЗВРАТ':'ОТМЕНА ЧЕКА'}}</p>
                <p v-if="doc.dining==='takeaway'" class="pp-title">С СОБОЙ</p>
                <p class="pp-title">{{doc.title}} № {{doc.orderNumber}}</p>
                <p v-if="doc.place" class="pp-row"><span>{{doc.place}}</span></p>
                <p class="pp-row"><span>{{formatter.format(new Date(doc.at))}}</span><span>{{doc.byName}}</span></p>
                <hr class="pp-rule">
                <div v-for="line in doc.lines" :key="line.id" class="pp-line">
                    <span class="pp-name">{{line.name}}</span>
                    <span class="pp-row"><span>{{line.qty}} x {{money(line.price)}}</span><span>{{money(line.qty*line.price)}}</span></span>
                </div>
                <hr class="pp-rule">
                <p v-if="doc.tax" class="pp-row"><span>Налог</span><span>{{money(doc.tax)}}</span></p>
                <p class="pp-row pp-total"><span>{{isVoid?'Возврат':'Итого'}}</span><span>{{money(total)}}</span></p>
                <p v-for="(item,index) in payments" :key="index" class="pp-row"><span>{{payName(item.payTypeId)}}</span><span>{{money(item.amount)}}</span></p>
                <p class="pp-thanks">Спасибо!</p>
            </article>
            <div class="pp-actions">
                <button type="button" class="pp-btn pp-btn--go" @click="print.printInBrowser">Печать через браузер</button>
                <button type="button" class="pp-btn" @click="print.closePaper">Закрыть</button>
            </div>
        </div>
    </div>
</template>
