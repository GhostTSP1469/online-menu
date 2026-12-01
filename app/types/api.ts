import type {Employee,Hall,Category,Dish,ModifierGroup,DeleteReason,PayType,Discount,Order,Payment,KitchenTicket,KitchenState,SplitItem,Shift,CashMoveKind,ShiftReport,Expense,PeriodQuery,PeriodReport,Product,Unit,Warehouse,Supplier,Recipe,RecipeItem,StockDoc,StockDocKind,StockDocQuery,StockBalance,LowStockItem,MovementReport,DeliveryZone,Customer,Delivery,DeliveryStatus,DeliveryPayKind,DeliveryType,CancelReason,CourierSummary,Markup,CashShift,OrderDocument,StaffMember,RoleRef,Role,Right,KitchenStation,StopItem,RefKind,Table,Modifier,PayTypeKind,DiscountKind,Printer,PrinterKind,PrintResult,Dining,Tax,DishVariant} from './index'

export class ApiError extends Error{
    status:number
    constructor(status:number,message:string){
        super(message)
        this.status=status
        this.name='ApiError'
    }
}

export type LoginResult={token:string,employee:Employee}
export type MenuResult={categories:Category[],dishes:Dish[],modifierGroups:ModifierGroup[]}
export type LineModifierInput={modifierId:number}
export type AddLineInput={dishId:number,qty:number,modifiers?:LineModifierInput[],course?:number,seat?:number,variantId?:number}
export type UpdateLineInput={qty?:number,modifiers?:LineModifierInput[],course?:number}
export type OrderUpdate={tableId?:number,guests?:number,waiterId?:number,dining?:Dining}
export type SplitResult={from:Order,to:Order}
export type ExpenseInput={category:string,amount:number,comment:string,date:string}

export type ProductInput={name:string,unit:Unit,category:string,minStock:number,cost:number}
export type SupplierInput={name:string,phone:string,inn:string}
export type StockDocLineInput={productId:number,qty:number,price?:number}
export type StockDocInput={kind:Exclude<StockDocKind,'sale'|'refund'>,date:string,warehouseId:number,toWarehouseId?:number|null,supplierId?:number|null,reason?:string,comment?:string,responsible?:string,outputProductId?:number|null,outputQty?:number,lines:StockDocLineInput[]}
export type MovementQuery={productId:number,from:string,to:string,warehouseId?:number|null}
export type DeliveryInput={type?:DeliveryType,customerName:string,phone:string,address?:string,addressId?:number|null,comment:string,zoneId:number,desiredAt:string|null,payKind:DeliveryPayKind,changeFrom:number|null,useBonus?:number,lines:AddLineInput[]}
export type DeliveryUpdate={customerName?:string,phone?:string,address?:string,addressId?:number|null,comment?:string,zoneId?:number,desiredAt?:string|null,payKind?:DeliveryPayKind,changeFrom?:number|null}
export type DeliveryQuery={active?:boolean,from?:string,to?:string}

export type EmployeeInput={name:string,role:Role,pin?:string,active?:boolean,stationId?:number|null}
export type CategoryInput={name:string,parentId:number|null,color:string,order:number}
export type DishInput={name:string,price:number,categoryId:number,byWeight:boolean,modifierGroupIds:number[],stationId:number,cookMinutes:number,active:boolean,variants?:DishVariant[]}
export type ModifierInput={id?:number,name:string,price:number}
export type ModifierGroupInput={name:string,min:number,max:number,modifiers:ModifierInput[]}
export type HallInput={name:string}
export type TableInput={hallId:number,name:string,seats:number,x:number,y:number,w:number,h:number}
export type DeleteReasonInput={name:string,forPrinted:boolean,forUnprinted:boolean,forPrecheck:boolean}
export type PayTypeInput={name:string,kind:PayTypeKind}
export type DiscountInput={name:string,kind:DiscountKind,value:number}
export type DeliveryZoneInput={name:string,fee:number,minOrder:number}
export type TaxInput={name:string,rate:number,included:boolean,active:boolean}
export type PrinterInput={name:string,address:string,kind:PrinterKind,main:boolean,active:boolean}
export type RefInputs={categories:CategoryInput,dishes:DishInput,modifierGroups:ModifierGroupInput,halls:HallInput,tables:TableInput,deleteReasons:DeleteReasonInput,payTypes:PayTypeInput,discounts:DiscountInput,markups:DiscountInput,deliveryZones:DeliveryZoneInput,printers:PrinterInput,taxes:TaxInput}
export type RefItems={categories:Category,dishes:Dish,modifierGroups:ModifierGroup,halls:Hall,tables:Table,deleteReasons:DeleteReason,payTypes:PayType,discounts:Discount,markups:Markup,deliveryZones:DeliveryZone,printers:Printer,taxes:Tax}
export type StopInput={stop:boolean,remaining:number|null}
export type BumpInput={orderId:number,packageNo:number,stationId?:number|null}

export interface Api{
    login(pin:string):Promise<LoginResult>
    getHalls():Promise<Hall[]>
    getMenu():Promise<MenuResult>
    getDeleteReasons():Promise<DeleteReason[]>
    getPayTypes():Promise<PayType[]>
    getDiscounts():Promise<Discount[]>
    getOpenOrders():Promise<Order[]>
    getOrder(id:number):Promise<Order>
    createOrder(data:{tableId:number|null,guests:number,dining?:Dining}):Promise<Order>
    addLine(orderId:number,data:AddLineInput):Promise<Order>
    updateLine(orderId:number,lineId:number,data:UpdateLineInput):Promise<Order>
    deleteLine(orderId:number,lineId:number,reasonId:number):Promise<Order>
    sendOrder(orderId:number):Promise<Order>
    serveCourse(orderId:number,course:number):Promise<Order>
    applyDiscount(orderId:number,discountId:number,managerPin?:string,lineId?:number|null):Promise<Order>
    removeDiscount(orderId:number,lineId?:number|null):Promise<Order>
    getMarkups():Promise<Markup[]>
    applyMarkup(orderId:number,markupId:number,managerPin?:string,lineId?:number|null):Promise<Order>
    removeMarkup(orderId:number,lineId?:number|null):Promise<Order>
    updateOrder(orderId:number,data:OrderUpdate):Promise<Order>
    setLineSeat(orderId:number,lineId:number,seat:number):Promise<Order>
    splitBySeats(orderId:number,seats:number[]):Promise<SplitResult>
    getOrderDocuments(orderId:number):Promise<OrderDocument[]>
    splitOrder(orderId:number,items:SplitItem[]):Promise<SplitResult>
    moveOrder(orderId:number,tableId:number):Promise<Order>
    precheck(orderId:number,bySeat?:boolean):Promise<Order>
    cancelPrecheck(orderId:number,reasonId:number):Promise<Order>
    pay(orderId:number,payments:Payment[]):Promise<Order>
    getClosedOrders():Promise<Order[]>
    cancelOrder(orderId:number,reasonId:number|null):Promise<Order>
    getTaxes():Promise<Tax[]>
    refundOrder(orderId:number,items:SplitItem[],reasonId:number,managerPin?:string):Promise<Order>
    getPrinters():Promise<Printer[]>
    printDocument(printerId:number,document:OrderDocument):Promise<PrintResult>
    prepay(orderId:number,payments:Payment[]):Promise<Order>
    voidOrder(orderId:number,reasonId:number,managerPin?:string):Promise<Order>
    getKitchenQueue(stationId?:number|null):Promise<KitchenTicket[]>
    setLineKitchenState(lineId:number,state:KitchenState):Promise<KitchenTicket>
    getCurrentShift():Promise<Shift|null>
    openShift(startCash?:number):Promise<Shift>
    getCashShift():Promise<CashShift|null>
    closeCashShift():Promise<ShiftReport>
    closeGeneralShift():Promise<ShiftReport>
    getGeneralReports():Promise<ShiftReport[]>
    cashMove(kind:CashMoveKind,amount:number,comment:string):Promise<Shift>
    getXReport():Promise<ShiftReport>
    closeShift():Promise<ShiftReport>
    getZReports():Promise<ShiftReport[]>
    getExpenseCategories():Promise<string[]>
    getExpenses(query:PeriodQuery):Promise<Expense[]>
    createExpense(data:ExpenseInput):Promise<Expense>
    deleteExpense(id:number):Promise<void>
    getPeriodReport(query:PeriodQuery):Promise<PeriodReport>
    getProducts():Promise<Product[]>
    createProduct(data:ProductInput):Promise<Product>
    updateProduct(id:number,data:Partial<ProductInput>):Promise<Product>
    getWarehouses():Promise<Warehouse[]>
    getSuppliers():Promise<Supplier[]>
    createSupplier(data:SupplierInput):Promise<Supplier>
    getRecipes():Promise<Recipe[]>
    saveRecipe(dishId:number,items:RecipeItem[]):Promise<Recipe>
    getStockDocs(query:StockDocQuery):Promise<StockDoc[]>
    getStockDoc(id:number):Promise<StockDoc>
    createStockDoc(data:StockDocInput):Promise<StockDoc>
    updateStockDoc(id:number,data:StockDocInput):Promise<StockDoc>
    deleteStockDoc(id:number):Promise<void>
    postStockDoc(id:number):Promise<StockDoc>
    unpostStockDoc(id:number):Promise<StockDoc>
    getStock(warehouseId:number|null):Promise<StockBalance[]>
    getLowStock():Promise<LowStockItem[]>
    getMovementReport(query:MovementQuery):Promise<MovementReport>
    getDeliveryZones():Promise<DeliveryZone[]>
    getCouriers():Promise<Employee[]>
    findCustomers(text:string):Promise<Customer[]>
    getCustomerHistory(customerId:number):Promise<Delivery[]>
    getDeliveries(query:DeliveryQuery):Promise<Delivery[]>
    getDelivery(id:number):Promise<Delivery>
    createDelivery(data:DeliveryInput):Promise<Delivery>
    updateDelivery(id:number,data:DeliveryUpdate):Promise<Delivery>
    getDeliveryCancelReasons():Promise<CancelReason[]>
    setDeliveryStatus(id:number,status:DeliveryStatus,cancelReasonId?:number):Promise<Delivery>
    assignCourier(id:number,courierId:number|null):Promise<Delivery>
    getMyDeliveries():Promise<CourierSummary>
    getAvailableDeliveries():Promise<Delivery[]>
    takeDelivery(id:number):Promise<Delivery>
    findCustomerByPhone(phone:string):Promise<Customer|null>
    getStaff():Promise<StaffMember[]>
    createEmployee(data:EmployeeInput):Promise<StaffMember>
    updateEmployee(id:number,data:Partial<EmployeeInput>):Promise<StaffMember>
    getRoles():Promise<RoleRef[]>
    updateRole(id:Role,rights:Right[]):Promise<RoleRef>
    getKitchenStations():Promise<KitchenStation[]>
    createRef<K extends RefKind>(kind:K,data:RefInputs[K]):Promise<RefItems[K]>
    updateRef<K extends RefKind>(kind:K,id:number,data:Partial<RefInputs[K]>):Promise<RefItems[K]>
    deleteRef(kind:RefKind,id:number):Promise<void>
    getStopList():Promise<StopItem[]>
    setStop(dishId:number,data:StopInput):Promise<StopItem>
    bumpTicket(data:BumpInput):Promise<KitchenTicket>
    recallTicket(stationId?:number|null):Promise<KitchenTicket>
}
