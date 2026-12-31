import { requestActor, json } from '@/lib/auth';
import { intakeConfig } from '@/lib/intake';
import {facebookStatus} from '@/lib/facebook-inbox';
import { waStatus } from '@/lib/whatsapp';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const present = (name: string) => Boolean(process.env[name]?.trim());
export async function GET() {
  try {
    const actor = await requestActor();
    if (actor.role !== 'director') return json({error:'Acceso no autorizado'},403);
    const privacy = intakeConfig();
    const whatsapp = waStatus();
    return json({
      privacy: {
        approved:privacy.approved, intakeEnabled:privacy.enabled,
        fields: [
          ['Responsable legal',present('LM_PRIVACY_CONTROLLER')],
          ['Domicilio comercial',present('LM_PRIVACY_ADDRESS')],
          ['Canal de privacidad',present('LM_PRIVACY_CONTACT')],
          ['Versión del aviso',present('LM_PRIVACY_VERSION')],
          ['URL del aviso',present('LM_PRIVACY_NOTICE_URL')],
          ['Aprobación expresa',process.env.LM_PRIVACY_APPROVED==='1']
        ].map(([label,configured])=>({label,configured}))
      },
      whatsapp: {
        ...whatsapp,
        fields:[
          ['Cuenta de WhatsApp Business (WABA)',present('LM_WHATSAPP_WABA_ID')],
          ['Número de teléfono en Meta (ID)',present('LM_WHATSAPP_PHONE_NUMBER_ID')],
          ['Token autorizado de Meta',present('LM_WHATSAPP_TOKEN')],
          ['Secreto de aplicación',present('LM_WHATSAPP_APP_SECRET')],
          ['Token de verificación webhook',present('LM_WHATSAPP_VERIFY_TOKEN')]
        ].map(([label,configured])=>({label,configured})),
        providerVerified:false,
        verificationMeaning:'La presencia de variables no acredita conexión ni recepción. Usa la verificación de cuenta y un mensaje de prueba autorizado.'
      },
      facebook:facebookStatus(),
      email:{manualDrafts:true,providerConnected:false},
      social:{manualDrafts:true,providerConnected:false},
      metaBusinessAgent:{connectedToLM:false,eligibility:'NO_VERIFICADA',externalAgentState:'NO_VERIFICADO',externalRoutingChanged:false},
      observedAt:new Date().toISOString()
    });
  } catch { return json({error:'No se pudieron consultar las integraciones'},503); }
}
