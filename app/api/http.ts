import type {Api} from '~/types/api'
import {ApiError} from '~/types/api'

function readToken(){
    try{
        const raw=localStorage.getItem('rc-auth')
        if(raw){
            const saved=JSON.parse(raw)
            if(saved&&saved.token){
                return String(saved.token)
            }
        }
    }catch(error){
        return ''
    }
    return ''
}

function q(value:string){
    return encodeURIComponent(value)
}

function lineOrNull(lineId:number|null|undefined){
    if(lineId===undefined||lineId===null){
        return null
    }
    return lineId
}

function lineQuery(lineId:number|null|undefined){
    if(lineId===undefined||lineId===null){
        return ''
    }
    return '?lineId='+lineId
}

function pickStation(stationId:number|null|undefined){
    if(stationId===undefined){
        return null
    }
    return stationId
}

export function createHttpApi(base:string):Api{
    async function request<T>(method:string,path:string,body?:unknown):Promise<T>{
        const headers:Record<string,string>={'Content-Type':'application/json'}
        const token=readToken()
        if(token){
            headers.Authorization='Bearer '+token
        }
        const options:RequestInit={method,headers}
        if(body!==undefined){
            options.body=JSON.stringify(body)
        }
        let response:Response
        try{
            response=await fetch(base+path,options)
        }catch(error){
            throw new ApiError(0,'Нет связи с сервером')
        }
        const text=await response.text()
        let data:any=null
        if(text){
            try{
                data=JSON.parse(text)
            }catch(error){
                data=text
            }
        }
        if(!response.ok){
            let message=response.statusText
            if(data&&typeof data==='object'&&data.message){
                message=data.message
            }else if(typeof data==='string'&&data){
                message=data
            }
            throw new ApiError(response.status,message)
        }
        return data as T
    }

    return {
        login:pin=>request('POST','/auth/pin',{pin}),
        getHalls:()=>request('GET','/halls'),
        getMenu:()=>request('GET','/menu'),
        getDeleteReasons:()=>request('GET','/delete-reasons'),
        getPayTypes:()=>request('GET','/pay-types'),
        getOpenOrders:()=>request('GET','/orders?status=open'),
        getOrder:id=>request('GET','/orders/'+id),
        createOrder:data=>request('POST','/orders',data),
        addLine:(orderId,data)=>request('POST','/orders/'+orderId+'/lines',data),
        updateLine:(orderId,lineId,data)=>request('PATCH','/orders/'+orderId+'/lines/'+lineId,data),
        deleteLine:(orderId,lineId,reasonId)=>request('DELETE','/orders/'+orderId+'/lines/'+lineId+'?reason='+reasonId),
        sendOrder:orderId=>request('POST','/orders/'+orderId+'/send'),
        precheck:(orderId,bySeat)=>request('POST','/orders/'+orderId+'/precheck',{bySeat:bySeat===true}),
        cancelPrecheck:(orderId,reasonId)=>request('POST','/orders/'+orderId+'/precheck/cancel',{reasonId}),
        pay:(orderId,payments)=>request('POST','/orders/'+orderId+'/pay',{payments}),
        getKitchenQueue:stationId=>{
            if(stationId===undefined||stationId===null){
                return request('GET','/kitchen')
            }
            return request('GET','/kitchen?stationId='+stationId)
        },
        setLineKitchenState:(lineId,state)=>request('PATCH','/kitchen/lines/'+lineId,{state}),
        getDiscounts:()=>request('GET','/discounts'),
        serveCourse:(orderId,course)=>request('POST','/orders/'+orderId+'/courses/'+course+'/serve'),
        applyDiscount:(orderId,discountId,managerPin,lineId)=>request('POST','/orders/'+orderId+'/discount',{discountId,managerPin,lineId:lineOrNull(lineId)}),
        removeDiscount:(orderId,lineId)=>request('DELETE','/orders/'+orderId+'/discount'+lineQuery(lineId)),
        getMarkups:()=>request('GET','/markups'),
        applyMarkup:(orderId,markupId,managerPin,lineId)=>request('POST','/orders/'+orderId+'/markup',{markupId,managerPin,lineId:lineOrNull(lineId)}),
        removeMarkup:(orderId,lineId)=>request('DELETE','/orders/'+orderId+'/markup'+lineQuery(lineId)),
        updateOrder:(orderId,data)=>request('PATCH','/orders/'+orderId,data),
        setLineSeat:(orderId,lineId,seat)=>request('PATCH','/orders/'+orderId+'/lines/'+lineId+'/seat',{seat}),
        splitBySeats:(orderId,seats)=>request('POST','/orders/'+orderId+'/split-seats',{seats}),
        getOrderDocuments:orderId=>request('GET','/orders/'+orderId+'/documents'),
        prepay:(orderId,payments)=>request('POST','/orders/'+orderId+'/prepay',{payments}),
        getPrinters:()=>request('GET','/printers'),
        printDocument:(printerId,document)=>request('POST','/printers/'+printerId+'/print',{document}),
        getTaxes:()=>request('GET','/taxes'),
        refundOrder:(orderId,items,reasonId,managerPin)=>request('POST','/orders/'+orderId+'/refund',{items,reasonId,managerPin:managerPin||null}),
        cancelOrder:(orderId,reasonId)=>request('POST','/orders/'+orderId+'/cancel',{reasonId}),
        getClosedOrders:()=>request('GET','/orders?status=closed'),
        voidOrder:(orderId,reasonId,managerPin)=>request('POST','/orders/'+orderId+'/void',{reasonId,managerPin:managerPin||null}),
        splitOrder:(orderId,items)=>request('POST','/orders/'+orderId+'/split',{items}),
        moveOrder:(orderId,tableId)=>request('POST','/orders/'+orderId+'/move',{tableId}),
        getCurrentShift:()=>request('GET','/shifts/current'),
        openShift:startCash=>request('POST','/shifts',{startCash}),
        getCashShift:()=>request('GET','/cash-shifts/current'),
        closeCashShift:()=>request('POST','/cash-shifts/current/close'),
        closeGeneralShift:()=>request('POST','/shifts/current/close'),
        getGeneralReports:()=>request('GET','/shifts/general-reports'),
        cashMove:(kind,amount,comment)=>request('POST','/shifts/current/cash',{kind,amount,comment}),
        getXReport:()=>request('GET','/shifts/current/x-report'),
        closeShift:()=>request('POST','/shifts/current/close'),
        getZReports:()=>request('GET','/shifts/z-reports'),
        getExpenseCategories:()=>request('GET','/expense-categories'),
        getExpenses:query=>request('GET','/expenses?from='+encodeURIComponent(query.from)+'&to='+encodeURIComponent(query.to)),
        createExpense:data=>request('POST','/expenses',data),
        deleteExpense:id=>request('DELETE','/expenses/'+id),
        getPeriodReport:query=>request('GET','/reports/period?from='+encodeURIComponent(query.from)+'&to='+encodeURIComponent(query.to)),
        getProducts:()=>request('GET','/warehouse/products'),
        createProduct:data=>request('POST','/warehouse/products',data),
        updateProduct:(id,data)=>request('PATCH','/warehouse/products/'+id,data),
        getWarehouses:()=>request('GET','/warehouse/warehouses'),
        getSuppliers:()=>request('GET','/warehouse/suppliers'),
        createSupplier:data=>request('POST','/warehouse/suppliers',data),
        getRecipes:()=>request('GET','/warehouse/recipes'),
        saveRecipe:(dishId,items)=>request('PUT','/warehouse/recipes/'+dishId,{items}),
        getStockDocs:query=>{
            let path='/warehouse/docs?from='+q(query.from)+'&to='+q(query.to)
            if(query.kind){
                path+='&kind='+query.kind
            }
            return request('GET',path)
        },
        getStockDoc:id=>request('GET','/warehouse/docs/'+id),
        createStockDoc:data=>request('POST','/warehouse/docs',data),
        updateStockDoc:(id,data)=>request('PUT','/warehouse/docs/'+id,data),
        deleteStockDoc:id=>request('DELETE','/warehouse/docs/'+id),
        postStockDoc:id=>request('POST','/warehouse/docs/'+id+'/post'),
        unpostStockDoc:id=>request('POST','/warehouse/docs/'+id+'/unpost'),
        getStock:warehouseId=>{
            let path='/warehouse/stock'
            if(warehouseId!==null){
                path+='?warehouseId='+warehouseId
            }
            return request('GET',path)
        },
        getLowStock:()=>request('GET','/warehouse/low-stock'),
        getMovementReport:query=>{
            let path='/warehouse/movement?productId='+query.productId+'&from='+q(query.from)+'&to='+q(query.to)
            if(query.warehouseId!==undefined&&query.warehouseId!==null){
                path+='&warehouseId='+query.warehouseId
            }
            return request('GET',path)
        },
        getDeliveryZones:()=>request('GET','/delivery/zones'),
        getCouriers:()=>request('GET','/delivery/couriers'),
        findCustomers:text=>request('GET','/delivery/customers?search='+q(text)),
        getCustomerHistory:customerId=>request('GET','/delivery/customers/'+customerId+'/history'),
        getDeliveries:query=>{
            const params:string[]=[]
            if(query.active){
                params.push('active=1')
            }
            if(query.from){
                params.push('from='+q(query.from))
            }
            if(query.to){
                params.push('to='+q(query.to))
            }
            let path='/deliveries'
            if(params.length){
                path+='?'+params.join('&')
            }
            return request('GET',path)
        },
        getDelivery:id=>request('GET','/deliveries/'+id),
        createDelivery:data=>request('POST','/deliveries',data),
        updateDelivery:(id,data)=>request('PATCH','/deliveries/'+id,data),
        getDeliveryCancelReasons:()=>request('GET','/delivery/cancel-reasons'),
        setDeliveryStatus:(id,status,cancelReasonId)=>request('POST','/deliveries/'+id+'/status',{status,cancelReasonId}),
        assignCourier:(id,courierId)=>request('POST','/deliveries/'+id+'/courier',{courierId}),
        getMyDeliveries:()=>request('GET','/courier/deliveries'),
        getAvailableDeliveries:()=>request('GET','/courier/available'),
        takeDelivery:id=>request('POST','/courier/deliveries/'+id+'/take'),
        findCustomerByPhone:phone=>request('GET','/delivery/customers/by-phone?phone='+q(phone)),
        getStaff:()=>request('GET','/refs/employees'),
        createEmployee:data=>request('POST','/refs/employees',data),
        updateEmployee:(id,data)=>request('PATCH','/refs/employees/'+id,data),
        getRoles:()=>request('GET','/refs/roles'),
        updateRole:(id,rights)=>request('PUT','/refs/roles/'+id,{rights}),
        getKitchenStations:()=>request('GET','/kitchen/stations'),
        createRef:(kind,data)=>request('POST','/refs/'+kind,data),
        updateRef:(kind,id,data)=>request('PATCH','/refs/'+kind+'/'+id,data),
        deleteRef:(kind,id)=>request('DELETE','/refs/'+kind+'/'+id),
        getStopList:()=>request('GET','/stoplist'),
        setStop:(dishId,data)=>request('PUT','/stoplist/'+dishId,data),
        bumpTicket:data=>request('POST','/kitchen/tickets/'+data.orderId+'/'+data.packageNo+'/bump',{stationId:pickStation(data.stationId)}),
        recallTicket:stationId=>request('POST','/kitchen/recall',{stationId:pickStation(stationId)})
    }
}
