import type {Employee,Hall,Table,DeleteReason,PayType,Right,ModifierGroup,Discount,Markup,RoleRef,KitchenStation,Printer,Tax} from '~/types'

export type MockEmployee=Employee&{pin:string,active:boolean,stationId:number|null}

const allRights:Right[]=['order.create','order.any','line.delete','line.deletePrinted','precheck.print','precheck.cancel','pay','kitchen','reports','shift','shift.manage','discount.apply','order.split','order.move','expenses','warehouse.view','warehouse.edit','delivery.manage','delivery.courier','shift.closeGeneral','shift.closeCash','shift.closeWithOpen','markup.apply','refs.edit','stoplist.edit','order.void']

export const employees:MockEmployee[]=[
    {id:1,name:'Анна',role:'waiter',pin:'1111',rights:['order.create','line.delete','precheck.print','order.split','order.move'],active:true,stationId:null},
    {id:2,name:'Тимур',role:'waiter',pin:'2222',rights:['order.create','line.delete','precheck.print','order.split','order.move'],active:true,stationId:null},
    {id:3,name:'Кассир',role:'cashier',pin:'3333',rights:['order.create','order.any','line.delete','precheck.print','pay','reports','shift','shift.manage','shift.closeCash','shift.closeGeneral','order.split','order.move','delivery.manage','stoplist.edit'],active:true,stationId:null},
    {id:4,name:'Давид',role:'manager',pin:'9999',rights:allRights,active:true,stationId:null},
    {id:12,name:'Владелец',role:'owner',pin:'1010',rights:allRights,active:true,stationId:null},
    {id:5,name:'Повар',role:'cook',pin:'5555',rights:['kitchen'],active:true,stationId:null},
    {id:6,name:'Кладовщик',role:'storekeeper',pin:'4444',rights:['warehouse.view','warehouse.edit'],active:true,stationId:null},
    {id:7,name:'Курьер Максим',role:'courier',pin:'7777',rights:['delivery.courier'],active:true,stationId:null},
    {id:8,name:'Курьер Олег',role:'courier',pin:'8888',rights:['delivery.courier'],active:true,stationId:null},
    {id:9,name:'Повар холодного цеха',role:'cook',pin:'5556',rights:['kitchen'],active:true,stationId:2},
    {id:10,name:'Бармен',role:'cook',pin:'6666',rights:['kitchen'],active:true,stationId:3},
    {id:11,name:'Повар горячего цеха',role:'cook',pin:'5557',rights:['kitchen'],active:true,stationId:1}
]

function makeTables(hallId:number,firstId:number,cols:number,rows:number):Table[]{
    const tables:Table[]=[]
    const w=14
    const h=18
    const gapX=(100-cols*w)/(cols+1)
    const gapY=(100-rows*h)/(rows+1)
    let n=0
    for(let row=0;row<rows;row++){
        for(let col=0;col<cols;col++){
            n++
            let seats=4
            if(n%3===0){
                seats=2
            }
            if(n%5===0){
                seats=6
            }
            tables.push({
                id:firstId+n-1,
                hallId,
                name:String(firstId+n-1),
                x:Math.round(gapX+col*(w+gapX)),
                y:Math.round(gapY+row*(h+gapY)),
                w,
                h,
                seats
            })
        }
    }
    return tables
}

export const halls:Hall[]=[
    {id:1,name:'Основной',tables:makeTables(1,1,4,3)},
    {id:2,name:'Терраса',tables:makeTables(2,13,4,2)}
]

export const deleteReasons:DeleteReason[]=[
    {id:1,name:'Ошибка официанта',forPrinted:false,forUnprinted:true,forPrecheck:true},
    {id:2,name:'Гость отказался',forPrinted:true,forUnprinted:true,forPrecheck:true},
    {id:3,name:'Долго готовится',forPrinted:true,forUnprinted:false,forPrecheck:false},
    {id:4,name:'Порча',forPrinted:true,forUnprinted:false,forPrecheck:false}
]

export const payTypes:PayType[]=[
    {id:1,name:'Наличные',kind:'cash'},
    {id:2,name:'Карта',kind:'card'},
    {id:3,name:'Онлайн',kind:'online'}
]

export const modifierGroups:ModifierGroup[]=[
    {id:1,name:'Прожарка',min:1,max:1,modifiers:[
        {id:1,groupId:1,name:'Rare',price:0},
        {id:2,groupId:1,name:'Medium rare',price:0},
        {id:3,groupId:1,name:'Medium',price:0},
        {id:4,groupId:1,name:'Medium well',price:0},
        {id:5,groupId:1,name:'Well done',price:0}
    ]},
    {id:2,name:'Соус',min:0,max:2,modifiers:[
        {id:6,groupId:2,name:'Перечный',price:150},
        {id:7,groupId:2,name:'Грибной',price:150},
        {id:8,groupId:2,name:'Сырный',price:120},
        {id:9,groupId:2,name:'Барбекю',price:100}
    ]},
    {id:3,name:'К шашлыку',min:0,max:1,modifiers:[
        {id:10,groupId:3,name:'Лаваш',price:0},
        {id:11,groupId:3,name:'Картофель фри',price:200},
        {id:12,groupId:3,name:'Овощи гриль',price:250}
    ]}
]

export const weightDishIds:number[]=[43,44,45]

export const dishModifierGroups:Record<number,number[]>={}

export const discounts:Discount[]=[
    {id:1,name:'Скидка 5%',kind:'percent',value:5},
    {id:2,name:'Скидка 10%',kind:'percent',value:10},
    {id:3,name:'Сотрудник 30%',kind:'percent',value:30},
    {id:4,name:'Комплимент 500',kind:'fixed',value:500}
]

export const expenseCategories:string[]=['Продукты','Зарплата','Аренда','Коммунальные','Хозтовары','Ремонт','Прочее']

export const markups:Markup[]=[
    {id:1,name:'Обслуживание 10%',kind:'percent',value:10},
    {id:2,name:'Банкет 15%',kind:'percent',value:15},
    {id:3,name:'Ночной тариф 5%',kind:'percent',value:5}
]

export const cashStation='Касса 1'

export const taxes:Tax[]=[
    {id:1,name:'НДС',rate:10,included:false,active:true}
]

export const printers:Printer[]=[
    {id:1,name:'Главная касса',address:'PRN-01',kind:'receipt',main:true,active:true},
    {id:2,name:'Бар',address:'PRN-02',kind:'receipt',main:false,active:true},
    {id:3,name:'Кухня',address:'PRN-03',kind:'kitchen',main:false,active:true}
]

export const roles:RoleRef[]=[
    {id:'waiter',name:'Официант',rights:['order.create','line.delete','precheck.print','order.split','order.move']},
    {id:'cashier',name:'Кассир',rights:['order.create','order.any','line.delete','precheck.print','pay','reports','shift','shift.manage','shift.closeCash','shift.closeGeneral','order.split','order.move','delivery.manage','stoplist.edit']},
    {id:'owner',name:'Владелец',rights:allRights.slice()},
    {id:'manager',name:'Менеджер',rights:allRights.slice()},
    {id:'cook',name:'Повар',rights:['kitchen']},
    {id:'courier',name:'Курьер',rights:['delivery.courier']},
    {id:'storekeeper',name:'Кладовщик',rights:['warehouse.view','warehouse.edit']}
]

export const allRightsList=allRights

export const kitchenStations:KitchenStation[]=[
    {id:1,name:'Горячий цех'},
    {id:2,name:'Холодный цех'},
    {id:3,name:'Бар'}
]

export const coldCategoryNames=['Салаты','Холодные закуски','Десерты','Роллы']
