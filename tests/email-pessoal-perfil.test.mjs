import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const ler=p=>readFile(new URL('../'+p,import.meta.url),'utf8')
test('menu do perfil abre webmail próprio sem consultar histórico financeiro ou caixas compartilhadas',async()=>{
 const [top,layout,pagina,api]=await Promise.all(['src/components/layout/TopBar.tsx','src/components/layout/LayoutInterno.tsx','src/pages/EmailPessoal.tsx','src/lib/colaborador-api.ts'].map(ler))
 assert.match(top,/<Mail size=\{15\} className="text-primary" \/> EMAIL/)
 assert.match(layout,/navegar\("\/meu-email"\)/)
 assert.match(layout,/if \(rotaEmailPessoal\) return <EmailPessoal/)
 assert.doesNotMatch(pagina,/buscarCaixasEmail|buscarCentralEmail|buscarRemetentesEmail|enviarEmailCliente|buscarMensagensPasta/)
 assert.match(pagina,/await enviarMeuEmail\(\{para,cc,bcc,/)
 assert.match(pagina,/<strong>\{caixa\.endereco\}<\/strong>/)
 assert.match(api,/\/api\/email-pessoal\/mensagens/)
})
