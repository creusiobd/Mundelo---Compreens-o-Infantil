import {z} from 'zod';
export const careRoles = ['LEGAL_GUARDIAN','FAMILY_CAREGIVER','PROFESSIONAL'] as const;
export const specialties = ['PSYCHOLOGIST','SPEECH_THERAPIST','THERAPIST','PEDIATRICIAN','PSYCHIATRIST'] as const;
export const careLabels: Record<string,string> = {LEGAL_GUARDIAN:'Responsável',FAMILY_CAREGIVER:'Cuidador',PROFESSIONAL:'Profissional',PSYCHOLOGIST:'Psicólogo',SPEECH_THERAPIST:'Fonoaudiólogo',THERAPIST:'Terapeuta',PEDIATRICIAN:'Pediatra',PSYCHIATRIST:'Psiquiatra'};
export const childAliases = ['Criança de teste 1','Criança de teste 2','Criança de teste 3'] as const;
const role = z.enum(careRoles), specialty = z.enum(specialties).nullable();
const uuid = z.string().uuid();
export const careSnapshot = z.object({
 children:z.array(z.object({id:uuid,alias:z.enum(childAliases),ageMonths:z.number().int().min(0).max(71),myRole:role,
  links:z.array(z.object({subjectId:uuid,alias:z.string().max(40),role,specialty})),
  pending:z.array(z.object({id:uuid,targetEmail:z.enum(['adulto-a@example.invalid','adulto-b@example.invalid','adulto-p@example.invalid']),role}))})),
 invitations:z.array(z.object({id:uuid,childAlias:z.enum(childAliases),role,specialty,inviterAlias:z.string().max(40)})),
});
export type CareSnapshot = z.infer<typeof careSnapshot>;
export type CareAction = 'snapshot'|'create_child'|'invite'|'accept_invite'|'revoke_link'|'cancel_invite';
export interface CarePort {care(action:CareAction,payload?:Record<string,unknown>):Promise<unknown>}
