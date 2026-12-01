import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Order,OrderLine,Payment,SplitItem,OrderDocument,SeatGroup,PayType,Dining} from '~/types'
import type {LineModifierInput,OrderUpdate} from '~/types/api'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

export type AddOptions={modifiers?:number[],course?:number,qty?:number,seat?:number,variantId?:number}

function toInput(ids:number[]):LineModifierInput[]{
    return ids.map(id=>({modifierId:id}))
}

export function lineAmount(line:OrderLine){
    let unit=line.price
    for(const modifier of line.modifiers){
        unit+=modifier.price
    }
    return Math.round(unit*line.qty*100)/100
}

export function lineTotal(line:OrderLine){
    let discount=0
    let markup=0
    if(line.discountAmount){
        discount=line.discountAmount
    }
    if(line.markupAmount){
        markup=line.markupAmount
    }
    return Math.round((lineAmount(line)-discount+markup)*100)/100
}

export const useOrderStore=defineStore('order',()=>{
    const current=ref<Order|null>(null)
    const currentCourse=ref(1)
    const currentSeat=ref(1)
    const documents=ref<OrderDocument[]>([])
    const entered=ref<Payment[]>([])

    const unsentLines=computed(()=>{
        if(!current.value){
            return []
        }
        return current.value.lines.filter(item=>item.packageNo===null&&!item.deleted)
    })

    const sentLines=computed(()=>{
        if(!current.value){
            return []
        }
        return current.value.lines.filter(item=>item.packageNo!==null)
    })

    const isLocked=computed(()=>{
        if(!current.value){
            return false
        }
        return current.value.status==='precheck'
    })

    const total=computed(()=>{
        if(!current.value){
            return 0
        }
        return current.value.total
    })

    const subtotal=computed(()=>{
        if(!current.value){
            return 0
        }
        return current.value.subtotal
    })

    const discountAmount=computed(()=>{
        if(!current.value){
            return 0
        }
        return current.value.discountAmount
    })

    const markupAmount=computed(()=>{
        if(!current.value){
            return 0
        }
        return current.value.markupAmount
    })

    const seats=computed(()=>{
        const list:number[]=[]
        if(current.value){
            let max=current.value.guests
            for(const line of current.value.lines){
                if(!line.deleted&&line.seat>max){
                    max=line.seat
                }
            }
            for(let seat=1;seat<=max;seat++){
                list.push(seat)
            }
        }
        return list
    })

    const seatGroups=computed(()=>{
        const groups:SeatGroup[]=[]
        if(current.value){
            for(const seat of seats.value){
                const lines=current.value.lines.filter(item=>!item.deleted&&item.seat===seat)
                if(!lines.length){
                    continue
                }
                let amount=0
                for(const line of lines){
                    amount+=lineTotal(line)
                }
                groups.push({seat,lines,amount:Math.round(amount*100)/100})
            }
        }
        return groups
    })

    const enteredSum=computed(()=>{
        let sum=0
        for(const payment of entered.value){
            sum+=payment.amount
        }
        return Math.round(sum*100)/100
    })

    const prepaidSum=computed(()=>{
        let sum=0
        if(current.value&&current.value.prepaid){
            for(const payment of current.value.prepaid){
                sum+=payment.amount
            }
        }
        return Math.round(sum*100)/100
    })

    const due=computed(()=>Math.max(0,Math.round((total.value-prepaidSum.value)*100)/100))

    const remaining=computed(()=>{
        return Math.max(0,Math.round((due.value-enteredSum.value)*100)/100)
    })

    const change=computed(()=>{
        return Math.max(0,Math.round((enteredSum.value-due.value)*100)/100)
    })

    const courses=computed(()=>{
        const list:number[]=[]
        if(current.value){
            for(const line of current.value.lines){
                if(!line.deleted&&!list.includes(line.course)){
                    list.push(line.course)
                }
            }
        }
        list.sort((a,b)=>a-b)
        return list
    })

    function requireId(){
        if(!current.value){
            throw new Error('Заказ не открыт')
        }
        return current.value.id
    }

    function isCourseCalled(course:number){
        if(!current.value){
            return false
        }
        return current.value.calledCourses.includes(course)
    }

    async function open(id:number){
        current.value=await useApi().getOrder(id)
        currentCourse.value=1
        currentSeat.value=1
        documents.value=[]
        entered.value=[]
        return current.value
    }

    async function create(tableId:number|null,guests:number,dining?:Dining){
        current.value=await useApi().createOrder({tableId,guests,dining})
        currentCourse.value=1
        currentSeat.value=1
        documents.value=[]
        entered.value=[]
        return current.value
    }

    async function add(dishId:number,options?:AddOptions){
        const id=requireId()
        let course=currentCourse.value
        let seat=currentSeat.value
        let qty=1
        let modifiers:number[]=[]
        let variantId:number|undefined=undefined
        if(options){
            if(options.variantId!==undefined){
                variantId=options.variantId
            }
            if(options.course!==undefined){
                course=options.course
            }
            if(options.seat!==undefined){
                seat=options.seat
            }
            if(options.qty!==undefined){
                qty=options.qty
            }
            if(options.modifiers){
                modifiers=options.modifiers
            }
        }
        if(modifiers.length){
            current.value=await useApi().addLine(id,{dishId,qty,course,seat,modifiers:toInput(modifiers)})
            return
        }
        const same=unsentLines.value.find(item=>item.dishId===dishId&&item.course===course&&item.seat===seat&&!item.modifiers.length&&(item.variantId||undefined)===variantId)
        if(same){
            current.value=await useApi().updateLine(id,same.id,{qty:same.qty+qty})
        }else{
            current.value=await useApi().addLine(id,{dishId,qty,course,seat,variantId})
        }
    }

    async function setQty(lineId:number,qty:number){
        current.value=await useApi().updateLine(requireId(),lineId,{qty})
    }

    async function setModifiers(lineId:number,modifierIds:number[]){
        current.value=await useApi().updateLine(requireId(),lineId,{modifiers:toInput(modifierIds)})
    }

    async function setLineCourse(lineId:number,course:number){
        current.value=await useApi().updateLine(requireId(),lineId,{course})
    }

    function setCourse(course:number){
        if(course>=1){
            currentCourse.value=course
        }
    }

    function nextCourse(){
        let max=currentCourse.value
        for(const course of courses.value){
            if(course>max){
                max=course
            }
        }
        currentCourse.value=max+1
    }

    function setSeat(seat:number){
        if(seat>=1&&seats.value.includes(seat)){
            currentSeat.value=seat
        }
    }

    async function addSeat(){
        if(!current.value){
            return
        }
        const guests=seats.value.length+1
        current.value=await useApi().updateOrder(current.value.id,{guests})
        currentSeat.value=guests
    }

    async function setLineSeat(lineId:number,seat:number){
        current.value=await useApi().setLineSeat(requireId(),lineId,seat)
    }

    async function splitBySeats(list:number[]){
        const result=await useApi().splitBySeats(requireId(),list)
        current.value=result.from
        return result.to
    }

    async function applyMarkup(markupId:number,managerPin?:string,lineId?:number|null){
        current.value=await useApi().applyMarkup(requireId(),markupId,managerPin,lineId)
    }

    async function removeMarkup(lineId?:number|null){
        current.value=await useApi().removeMarkup(requireId(),lineId)
    }

    async function update(data:OrderUpdate){
        current.value=await useApi().updateOrder(requireId(),data)
        return current.value
    }

    async function loadDocuments(){
        documents.value=await useApi().getOrderDocuments(requireId())
        return documents.value
    }

    async function serveCourse(course:number){
        current.value=await useApi().serveCourse(requireId(),course)
    }

    async function remove(lineId:number,reasonId:number){
        current.value=await useApi().deleteLine(requireId(),lineId,reasonId)
    }

    async function send(){
        current.value=await useApi().sendOrder(requireId())
    }

    async function applyDiscount(discountId:number,managerPin?:string,lineId?:number|null){
        current.value=await useApi().applyDiscount(requireId(),discountId,managerPin,lineId)
    }

    async function removeDiscount(lineId?:number|null){
        current.value=await useApi().removeDiscount(requireId(),lineId)
    }

    async function split(items:SplitItem[]){
        const result=await useApi().splitOrder(requireId(),items)
        current.value=result.from
        return result.to
    }

    async function moveTo(tableId:number){
        current.value=await useApi().moveOrder(requireId(),tableId)
        return current.value
    }

    async function precheck(bySeat?:boolean){
        current.value=await useApi().precheck(requireId(),bySeat===true)
    }

    async function cancelPrecheck(reasonId:number){
        current.value=await useApi().cancelPrecheck(requireId(),reasonId)
    }

    async function cancel(reasonId:number|null){
        current.value=await useApi().cancelOrder(requireId(),reasonId)
    }

    async function prepay(payments:Payment[]){
        current.value=await useApi().prepay(requireId(),payments)
        entered.value=[]
    }

    async function pay(payments:Payment[]){
        current.value=await useApi().pay(requireId(),payments)
        entered.value=[]
    }

    function addPayment(type:PayType,amount:number){
        if(!(amount>0)){
            return
        }
        if(type.kind!=='cash'&&amount>remaining.value){
            amount=remaining.value
        }
        if(!(amount>0)){
            return
        }
        entered.value.push({payTypeId:type.id,amount:Math.round(amount*100)/100})
    }

    function removePayment(index:number){
        entered.value.splice(index,1)
    }

    function clearPayments(){
        entered.value=[]
    }

    async function payEntered(){
        await pay(entered.value.slice())
    }

    function close(){
        current.value=null
        documents.value=[]
        entered.value=[]
    }

    onChange(async event=>{
        if(event.type==='order'&&current.value&&current.value.id===event.id){
            const fresh=await useApi().getOrder(event.id)
            if(current.value&&current.value.id===fresh.id){
                current.value=fresh
            }
        }
    })

    return {cancel,prepaidSum,due,prepay,current,currentCourse,currentSeat,documents,entered,enteredSum,remaining,change,addPayment,removePayment,clearPayments,payEntered,markupAmount,seats,seatGroups,setSeat,addSeat,setLineSeat,splitBySeats,applyMarkup,removeMarkup,update,loadDocuments,unsentLines,sentLines,isLocked,total,subtotal,discountAmount,courses,isCourseCalled,open,create,add,setQty,setModifiers,setLineCourse,setCourse,nextCourse,serveCourse,remove,send,applyDiscount,removeDiscount,split,moveTo,precheck,cancelPrecheck,pay,close}
})
