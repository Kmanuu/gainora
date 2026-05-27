// ============================================================================
// verifactuClient.ts — Cliente SOAP Verifactu (provider abstracto)
// ============================================================================
// El cliente real firma el sobre SOAP con XAdES-BES usando un certificado
// .p12 cargado desde env (base64). Sin certificado, el modo es MOCK: NO
// envía nada a AEAT pero deja un resultado válido para tests E2E.
//
// El CEO necesita:
//   1. Solicitar certificado FNMT como representante / empresa.
//   2. Exportarlo a .p12 con su passphrase.
//   3. Base64-encodearlo y pegarlo en VERIFACTU_CERT_P12_BASE64.
//   4. Poner la passphrase en VERIFACTU_CERT_PASSPHRASE.
//   5. Apuntar VERIFACTU_ENDPOINT al WSDL adecuado (PRE o PROD).
// Solo entonces este provider firma + envía de verdad.
// ============================================================================

export type SubmissionStatus = 'ACCEPTED' | 'REJECTED' | 'ERROR';

export interface SubmissionResult {
  status: SubmissionStatus;
  responseCode: string;
  responseMessage: string;
  responseXml: string;
}

export interface IVerifactuProvider {
  /// Envía un XML RegistroFactura ya construido a AEAT. El provider real
  /// envuelve en SOAP, firma con XAdES-BES y hace POST al endpoint.
  submit(args: { registroXml: string; tenantTaxId: string }): Promise<SubmissionResult>;
}

/// Mock determinista para tests + entornos sin certificado FNMT. NUNCA
/// envía nada por red. Devuelve ACCEPTED por defecto. Modos especiales
/// para forzar REJECTED/ERROR vía contenido del XML (tests E2E).
export class MockVerifactuProvider implements IVerifactuProvider {
  public submissions: Array<{ registroXml: string; tenantTaxId: string }> = [];

  async submit(args: { registroXml: string; tenantTaxId: string }): Promise<SubmissionResult> {
    this.submissions.push(args);
    // Heurística para tests: si el XML contiene "FORCE_REJECT" → REJECTED.
    if (args.registroXml.includes('FORCE_REJECT')) {
      return {
        status: 'REJECTED',
        responseCode: '1102',
        responseMessage: 'Error simulado por test — FORCE_REJECT presente.',
        responseXml: '<MockResponse><Rechazo /></MockResponse>',
      };
    }
    if (args.registroXml.includes('FORCE_ERROR')) {
      return {
        status: 'ERROR',
        responseCode: 'NETWORK',
        responseMessage: 'Error simulado por test — FORCE_ERROR presente.',
        responseXml: '',
      };
    }
    return {
      status: 'ACCEPTED',
      responseCode: '00',
      responseMessage: 'OK (modo mock — NO se ha enviado nada a AEAT real).',
      responseXml: `<MockResponse><Aceptado /><CSV>MOCK-${Date.now()}</CSV></MockResponse>`,
    };
  }
}

/// Stub del provider real. Lanza si se llama porque NO está implementada
/// la firma XAdES en este entorno. Cuando el certificado FNMT esté en env,
/// implementamos: (1) cargar .p12 desde VERIFACTU_CERT_P12_BASE64,
/// (2) firmar el envelope SOAP con xml-crypto, (3) POST al endpoint AEAT,
/// (4) parsear la respuesta XML.
export class RealVerifactuProvider implements IVerifactuProvider {
  constructor(
    private readonly opts: {
      certP12Base64: string;
      certPassphrase: string;
      endpoint: string;
    },
  ) {}

  async submit(_args: { registroXml: string; tenantTaxId: string }): Promise<SubmissionResult> {
    // Marcador para la siguiente iteración (cuando haya certificado real).
    // Pasos pendientes:
    //   1. Decodificar certP12Base64 + abrir con node-forge usando passphrase.
    //   2. Construir SOAP envelope con el registroXml dentro.
    //   3. Firmar con xml-crypto: <ds:Signature> XAdES-BES sobre el body.
    //   4. fetch POST opts.endpoint con header SOAPAction adecuado.
    //   5. Parsear <Aceptado>/<Rechazado> con CodigoErrorRegistro/Descripcion.
    throw new Error(
      'RealVerifactuProvider no implementado todavía — necesita firma XAdES (xml-crypto). El esqueleto está listo en verifactuClient.ts.',
    );
  }
}
