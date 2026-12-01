import type {Role} from '~/types'

const ranks:Record<Role,number>={waiter:1,cook:1,courier:1,storekeeper:1,cashier:2,manager:3,owner:4}

export function roleRank(role:Role){
    return ranks[role]
}

export function canAssignRole(actor:Role,target:Role){
    return roleRank(target)<roleRank(actor)
}

export function canEditMember(actor:Role,actorId:number,member:{id:number,role:Role}){
    if(member.id===actorId){
        return true
    }
    return roleRank(member.role)<roleRank(actor)
}
