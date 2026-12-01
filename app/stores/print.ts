import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {OrderDocument,Printer} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

type PrintJob={id:string,document:OrderDocument,at:string,error:string}

const storageKey='rc-print-queue'

function readJobs():PrintJob[]{
    try{
        const raw=localStorage.getItem(storageKey)
        if(raw){
            const list=JSON.parse(raw)
            if(Array.isArray(list)){
                return list
            }
        }
    }catch(error){
        return []
    }
    return []
}

function writeJobs(list:PrintJob[]){
    try{
        localStorage.setItem(storageKey,JSON.stringify(list))
    }catch(error){
        return
    }
}

export const usePrintStore=defineStore('print',()=>{
    const printers=ref<Printer[]>([])
    const jobs=ref<PrintJob[]>([])
    const paper=ref<OrderDocument|null>(null)
    const paperNote=ref('')
    const lastPrinter=ref('')
    const busy=ref(false)
    let started=false

    const receiptPrinters=computed(()=>{
        const list=printers.value.filter(item=>item.kind==='receipt')
        list.sort((a,b)=>Number(b.main)-Number(a.main))
        return list
    })
    const mainPrinter=computed(()=>printers.value.find(item=>item.main)||null)

    async function loadPrinters(){
        try{
            printers.value=await useApi().getPrinters()
        }catch(error){
            return
        }
    }

    async function send(document:OrderDocument){
        if(printers.value.length===0){
            await loadPrinters()
        }
        let error='Нет принтеров чеков'
        for(const printer of receiptPrinters.value){
            try{
                const result=await useApi().printDocument(printer.id,document)
                lastPrinter.value=result.printerName
                return ''
            }catch(caught){
                if(caught instanceof Error){
                    error=caught.message
                }
            }
        }
        if(receiptPrinters.value.length>1&&error!=='Нет связи'){
            return 'Принтеры чеков не отвечают'
        }
        return error
    }

    function keep(document:OrderDocument,error:string){
        const list=readJobs()
        list.push({id:Date.now()+'-'+Math.random(),document,at:new Date().toISOString(),error})
        writeJobs(list)
        jobs.value=list
    }

    async function print(document:OrderDocument){
        busy.value=true
        const error=await send(document)
        busy.value=false
        if(!error){
            return true
        }
        keep(document,error)
        show(document,error)
        return false
    }

    function show(document:OrderDocument,note?:string){
        paper.value=document
        paperNote.value=''
        if(note){
            paperNote.value=note
        }
    }

    function closePaper(){
        paper.value=null
        paperNote.value=''
    }

    function printInBrowser(){
        window.print()
    }

    async function retry(){
        const list=readJobs()
        if(!list.length||busy.value){
            jobs.value=list
            return
        }
        busy.value=true
        const left:PrintJob[]=[]
        for(const job of list){
            const error=await send(job.document)
            if(error){
                job.error=error
                left.push(job)
            }else if(paper.value&&paper.value.orderId===job.document.orderId&&paper.value.kind===job.document.kind&&paper.value.at===job.document.at){
                closePaper()
            }
        }
        writeJobs(left)
        jobs.value=left
        busy.value=false
    }

    function forget(id:string){
        const list=readJobs().filter(item=>item.id!==id)
        writeJobs(list)
        jobs.value=list
    }

    function start(){
        if(started||typeof window==='undefined'){
            return
        }
        started=true
        jobs.value=readJobs()
        window.addEventListener('online',()=>{
            retry()
        })
        setInterval(()=>{
            if(readJobs().length){
                retry()
            }
        },30000)
    }

    onChange(event=>{
        if(event.type==='refs'&&event.kind==='printers'){
            loadPrinters()
        }
    })

    return {printers,jobs,paper,paperNote,lastPrinter,busy,mainPrinter,loadPrinters,print,show,closePaper,printInBrowser,retry,forget,start}
})
