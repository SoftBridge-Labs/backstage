import CertificateVerification from "@/components/certificate-verification";

export const instant = false;

export default async function CertificateVerificationPage({
  params,
}: {
  params: Promise<{ certificateId: string }>;
}) {
  const { certificateId } = await params;
  return <CertificateVerification certificateId={certificateId} />;
}
