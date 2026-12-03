import { ContatosClientesShareBrasil } from "@/pages/ShareBrasil";

export default function GerenciarCotistas({ aoVoltar }: { aoVoltar?: () => void }) {
  return <ContatosClientesShareBrasil somenteCotistas aoVoltar={aoVoltar} />;
}
