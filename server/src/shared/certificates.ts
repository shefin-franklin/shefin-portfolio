export type CertificateInfo = { issuer: string; title: string; date: string };
export type CertificateBatch = CertificateInfo & {
  _id: string;
  recipients: { name: string; id: string }[];
};
export type CertificateRecord = CertificateInfo & { name: string };
export const batchSize = 50;
