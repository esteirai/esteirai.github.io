"use strict";
const $ = id => document.getElementById(id);
function tentativasConfig(){const v=Number(document.getElementById("tentativas")?.value);return Number.isInteger(v)&&v>=1&&v<=5?v:3;}
function qtdRegrasConfig(){const v=document.getElementById("qtdRegras")?.value;if(v==="automatico")return null;const n=Number(v);return Number.isInteger(n)&&n>=3&&n<=15?n:null;}
function extrairQtdRegras(plano,qtdSelecionada){
 const m=String(plano||"").match(/QUANTIDADE_CRITERIOS\s*:\s*(\d{1,2})/i);
 const n=m?Number(m[1]):NaN;
 if(!Number.isInteger(n)||n<3||n>15)throw new Error("Arquiteto não informou uma quantidade válida de critérios entre 3 e 15.");
 if(qtdSelecionada&&n!==qtdSelecionada)throw new Error("Arquiteto informou "+n+" critérios, mas o usuário travou "+qtdSelecionada+".");
 return n;
}
let controller = null;
let execIdAtual=0;
let wakeLockAtual=null;
let retomadaPendente=null;
let demoRodando=false;
const CHECKPOINT_KEY="esteirai_checkpoint";
const TIMEOUT_CHAMADA_MS=90000;
const cargosEditadosManualmente=new Set();
async function ativarWakeLock(){try{if("wakeLock" in navigator&&document.visibilityState==="visible")wakeLockAtual=await navigator.wakeLock.request("screen");}catch(e){}}
async function liberarWakeLock(){try{await wakeLockAtual?.release();}catch(e){}wakeLockAtual=null;}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&controller)ativarWakeLock();});
function esperarAbaVisivel(signal){return new Promise((resolve,reject)=>{if(document.visibilityState==="visible")return resolve();const limpar=()=>{document.removeEventListener("visibilitychange",ouvir);signal?.removeEventListener("abort",abortar);};const ouvir=()=>{if(document.visibilityState==="visible"){limpar();resolve();}};const abortar=()=>{limpar();reject(new DOMException("Cancelado","AbortError"));};document.addEventListener("visibilitychange",ouvir);signal?.addEventListener("abort",abortar,{once:true});});}
function salvarCheckpoint(dados){try{const limpo={...dados};delete limpo.apiKey;delete limpo.openRouterKey;delete limpo.chave;delete limpo.chaves;localStorage.setItem(CHECKPOINT_KEY,JSON.stringify({...limpo,quando:new Date().toISOString()}));}catch(e){}renderCheckpoint();}
function lerCheckpoint(){try{const v=JSON.parse(localStorage.getItem(CHECKPOINT_KEY)||"null");return v&&typeof v==="object"&&v.pedido?v:null;}catch(e){return null;}}
function apagarCheckpoint(){try{localStorage.removeItem(CHECKPOINT_KEY);}catch(e){}renderCheckpoint();}
function renderCheckpoint(){const box=document.getElementById("checkpointBox");if(!box)return;const cp=lerCheckpoint();box.hidden=!cp;if(cp){document.getElementById("checkpointTexto").textContent="Rascunho salvo neste navegador ("+new Date(cp.quando).toLocaleString("pt-BR")+"), etapa: "+(cp.etapa||"início")+". Nenhuma chave de API fica no rascunho.";}}

let entregaFinal = "";
let metaAtual=null;
let cardAtual=null;

const TEMPLATES = {
  plano: "Plano de Ação + Projeto Completo: entregue objetivo, escopo, etapas numeradas com responsáveis e prazos, recursos necessários, riscos e mitigação, cronograma e próximos passos imediatos.",
  vendas: "Página de Vendas (Copy + Estrutura): entregue headline, subheadline, dor, solução, benefícios, prova/autoridade, oferta, garantia, FAQ, CTA e estrutura seção por seção pronta para montar.",
  conteudo: "Estratégia de Conteúdo (7 dias): entregue calendário dia a dia com tema, gancho, formato, roteiro/resumo do conteúdo, CTA e métrica de sucesso de cada dia.",
  roteiro: "Roteiro de Vídeo Curto: entregue gancho de 3 segundos, roteiro falado cronometrado, cenas, texto na tela, CTA e legenda pronta.",
  proposta: "Proposta Comercial: entregue contexto, dor, solução, escopo, prazo, investimento com premissas claras, garantia quando houver, próximos passos e aceite.",
  email: "Sequência de E-mails: entregue 5 e-mails com assunto, prévia, corpo, CTA único por e-mail e intervalo de envio.",
  estudo: "Plano de Estudos: entregue diagnóstico, cronograma semanal, tópicos priorizados, método de revisão, simulados e metas mensuráveis.",
  produto: "Produto Digital Completo: entregue promessa, público, estrutura de módulos, entregáveis, bônus, página de oferta, FAQ e plano de lançamento.",
  sistemas: "Criar Sistemas: entregue visão do sistema e usuários, escopo do MVP e o que fica fora, arquitetura e stack justificada, modelo de dados com tabelas e campos, telas e fluxos principais, rotas ou endpoints da API, autenticação e permissões por perfil, regras de negócio numeradas, segurança e privacidade, estrutura de pastas e arquivos, plano de testes, deploy passo a passo e roadmap pós-MVP. Quando o pedido pedir código, entregue o código ou pseudocódigo executável das partes críticas, sem inventar credencial nem serviço pago sem avisar."
};
const TEMPLATE_CARDS=[
 ["plano","Plano de Ação","Projeto completo"],["vendas","Página de Vendas","Copy e estrutura"],["conteudo","Conteúdo 7 dias","Calendário pronto"],["roteiro","Vídeo Curto","Roteiro cronometrado"],["proposta","Proposta Comercial","Escopo e aceite"],["email","E-mails","Sequência de 5"],["estudo","Plano de Estudos","Cronograma e revisão"],["produto","Produto Digital","Estrutura completa"],["sistemas","Criar Sistemas","Arquitetura e deploy"]
];
/* Métricas locais: nenhum dado sai do navegador. */
const METRICAS_KEY="esteirai_metricas";
let metricasMemoria={};
function lerMetricas(){try{const v=JSON.parse(localStorage.getItem(METRICAS_KEY));if(v&&typeof v==="object"&&!Array.isArray(v))metricasMemoria=v;}catch(e){}return metricasMemoria;}
function salvarMetricas(m){metricasMemoria=m;try{localStorage.setItem(METRICAS_KEY,JSON.stringify(m));}catch(e){}}
function metrica(nome){const m=lerMetricas();m[nome]=(Number(m[nome])||0)+1;m.ultimaAtualizacao=new Date().toISOString();salvarMetricas(m);renderMetricas();}
function renderMetricas(){const box=$("metricas");if(!box)return;const m=lerMetricas();const itens=[["demo","Demos"],["inicio","Esteiras iniciadas"],["aprovado","Aprovações 100"],["exportacao","Exportações"]];box.innerHTML=itens.map(([k,r])=>'<div class="metrica"><b>'+(Number(m[k])||0)+'</b><span>'+r+'</span></div>').join("");}
function renderTemplates(){const box=$("templates");if(!box)return;box.innerHTML="";TEMPLATE_CARDS.forEach(([valor,titulo,desc])=>{const b=document.createElement("button");b.type="button";b.className="templateBtn"+($("template").value===valor?" ativo":"");b.innerHTML="<b>"+esc(titulo)+"</b><small>"+esc(desc)+"</small>";b.onclick=()=>{$("template").value=valor;renderTemplates();metrica("template_"+valor);$("pedido").focus();};box.appendChild(b);});}


/* ---------- Chave Universal BYOK: Gemini + OpenRouter ----------
   Nenhuma chave escrita no codigo: as chaves vem do usuario e ficam
   somente no localStorage deste navegador (ou na memoria da sessao). */
function criarStorageChave(storageKey){
  let memoria="";
  return {
    get(){try{return localStorage.getItem(storageKey)||memoria||"";}catch(e){return memoria;}},
    set(v){memoria=v;try{localStorage.setItem(storageKey,v);return true;}catch(e){return false;}},
    remove(){memoria="";try{localStorage.removeItem(storageKey);}catch(e){}}
  };
}
const storageGemini=criarStorageChave("esteiraai_gemini_key");
const storageOpenRouter=criarStorageChave("esteirai_openrouter_key");
function chaveGeminiSalva(){return storageGemini.get();}
function chaveOpenRouterSalva(){return storageOpenRouter.get();}
function temAlgumaChave(){return Boolean(chaveGeminiSalva()||chaveOpenRouterSalva());}
function ligarCampoChave(cfg){
  const atualizar=()=>{
    $(cfg.status).textContent=cfg.storage.get()?"✓ Chave salva neste navegador.":"Nenhuma chave salva ainda.";
    if(cfg.storage.get())$(cfg.campo).placeholder="Chave salva (cole outra para trocar)";
    if(typeof cfg.onChange==="function")cfg.onChange();
  };
  const salvar=()=>{
    const v=$(cfg.campo).value.trim();
    if(!v){$(cfg.status).textContent="Cole a chave antes de salvar.";return;}
    if(typeof cfg.onManualSave==="function")cfg.onManualSave();
    const persistiu=cfg.storage.set(v);
    $(cfg.campo).value="";
    if(persistiu)atualizar();
    else {$(cfg.status).textContent="Chave guardada só nesta sessão, navegador bloqueou armazenamento.";if(typeof cfg.onChange==="function")cfg.onChange();}
  };
  $(cfg.salvar).onclick=salvar;
  let timer;
  $(cfg.campo).addEventListener("paste",()=>setTimeout(()=>{if($(cfg.campo).value.trim())salvar();},0));
  $(cfg.campo).addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(()=>{if($(cfg.campo).value.trim().length>=20)salvar();},900);});
  $(cfg.limpar).onclick=()=>{if(typeof cfg.onClear==="function")cfg.onClear();cfg.storage.remove();$(cfg.campo).value="";$(cfg.campo).placeholder=cfg.placeholder;atualizar();};
  atualizar();
  return {salvar,atualizar};
}
const OPENROUTER_OAUTH_FLAG="esteirai_openrouter_oauth";
const OPENROUTER_PKCE_VERIFIER="esteirai_openrouter_pkce_verifier";
const OPENROUTER_PKCE_STATE="esteirai_openrouter_pkce_state";
const OPENROUTER_PKCE_TS="esteirai_openrouter_pkce_ts";
let openRouterOAuthMemoria=false;
function marcarOpenRouterOAuth(ativo){
  openRouterOAuthMemoria=Boolean(ativo);
  try{ativo?localStorage.setItem(OPENROUTER_OAUTH_FLAG,"1"):localStorage.removeItem(OPENROUTER_OAUTH_FLAG);}catch(e){}
}
function openRouterConectadoOAuth(){
  try{return localStorage.getItem(OPENROUTER_OAUTH_FLAG)==="1"||openRouterOAuthMemoria;}
  catch(e){return openRouterOAuthMemoria;}
}
const campoGemini=ligarCampoChave({campo:"apiKey",salvar:"salvarChave",limpar:"limparChave",status:"chaveStatus",storage:storageGemini,placeholder:"Cole sua chave Gemini",onChange:()=>sincronizarPadraoOpenRouterSeUnico()});
const campoOpenRouter=ligarCampoChave({campo:"openRouterKey",salvar:"salvarChaveOpenRouter",limpar:"limparChaveOpenRouter",status:"chaveOpenRouterStatus",storage:storageOpenRouter,placeholder:"Cole sua chave OpenRouter",onManualSave:()=>marcarOpenRouterOAuth(false),onClear:()=>marcarOpenRouterOAuth(false),onChange:()=>{atualizarOAuthOpenRouter();sincronizarPadraoOpenRouterSeUnico();}});
function capturarChavesDigitadas(){
  [["apiKey",storageGemini,campoGemini],["openRouterKey",storageOpenRouter,campoOpenRouter]].forEach(([campo,storage,controle])=>{
    const v=$(campo).value.trim();
    if(v){if(campo==="openRouterKey")marcarOpenRouterOAuth(false);storage.set(v);$(campo).value="";controle.atualizar();}
  });
}


/* ---------- OpenRouter OAuth PKCE (client-side, sem backend) ----------
   Fluxo oficial: verifier aleatorio guardado so na sessao, redirect para
   openrouter.ai/auth com challenge S256 e state, retorno com code de uso
   unico e troca em POST /api/v1/auth/keys. A chave criada fica no mesmo
   storage BYOK de sempre. Desconectar apaga a chave deste navegador;
   revogar na conta e em openrouter.ai/keys. */
function base64Url(bytes){
  let bin="";bytes.forEach(b=>{bin+=String.fromCharCode(b);});
  return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function aleatorioBase64Url(qtdBytes){
  const bytes=new Uint8Array(qtdBytes);crypto.getRandomValues(bytes);return base64Url(bytes);
}
async function desafioS256(verifier){
  const dados=new TextEncoder().encode(verifier);
  const hash=await crypto.subtle.digest("SHA-256",dados);
  return base64Url(new Uint8Array(hash));
}
function guardarPkceSessao(verifier,state){
  try{
    sessionStorage.setItem(OPENROUTER_PKCE_VERIFIER,verifier);
    sessionStorage.setItem(OPENROUTER_PKCE_STATE,state);
    sessionStorage.setItem(OPENROUTER_PKCE_TS,String(Date.now()));
    return sessionStorage.getItem(OPENROUTER_PKCE_VERIFIER)===verifier;
  }catch(e){return false;}
}
function lerPkceSessao(){
  try{return {verifier:sessionStorage.getItem(OPENROUTER_PKCE_VERIFIER)||"",state:sessionStorage.getItem(OPENROUTER_PKCE_STATE)||"",ts:Number(sessionStorage.getItem(OPENROUTER_PKCE_TS)||0)};}
  catch(e){return {verifier:"",state:"",ts:0};}
}
function limparPkceSessao(){
  try{[OPENROUTER_PKCE_VERIFIER,OPENROUTER_PKCE_STATE,OPENROUTER_PKCE_TS].forEach(k=>sessionStorage.removeItem(k));}catch(e){}
}
function urlCallbackOAuth(){
  return window.location.origin+window.location.pathname;
}
function atualizarOAuthOpenRouter(mensagem){
  const conectar=$("conectarOpenRouter"),desconectar=$("desconectarOpenRouter"),status=$("oauthOpenRouterStatus");
  if(!conectar||!desconectar||!status)return;
  const temChave=Boolean(chaveOpenRouterSalva());
  const viaOAuth=temChave&&openRouterConectadoOAuth();
  desconectar.hidden=!viaOAuth;
  conectar.textContent=viaOAuth?"Reconectar / trocar conta OpenRouter":"Conectar com OpenRouter";
  if(mensagem){status.textContent=mensagem;return;}
  status.textContent=viaOAuth
    ?"✓ Conectado ao OpenRouter neste navegador."
    :(temChave?"Chave OpenRouter manual salva neste navegador.":"Não conectado ao OpenRouter.");
}
async function conectarOpenRouter(){
  const status=$("oauthOpenRouterStatus");
  try{
    if(!window.isSecureContext||!crypto?.subtle||!crypto?.getRandomValues)
      throw new Error("A conexão segura com o OpenRouter precisa de HTTPS. Abra o site oficial e tente de novo.");
    const verifier=aleatorioBase64Url(32);
    const state=aleatorioBase64Url(16);
    if(!guardarPkceSessao(verifier,state))
      throw new Error("Seu navegador bloqueou o armazenamento da sessão, então não dá para concluir a conexão com segurança. Libere cookies/armazenamento deste site ou cole a chave manualmente.");
    const challenge=await desafioS256(verifier);
    const params=new URLSearchParams({
      callback_url:urlCallbackOAuth(),
      code_challenge:challenge,
      code_challenge_method:"S256",
      state:state,
      key_label:"EsteirAI"
    });
    if(status)status.textContent="Abrindo o OpenRouter para você autorizar...";
    window.location.assign("https://openrouter.ai/auth?"+params.toString());
  }catch(e){
    limparPkceSessao();
    atualizarOAuthOpenRouter("Não deu para iniciar a conexão: "+(e?.message||"erro inesperado")+" Você ainda pode colar a chave manualmente.");
  }
}
function desconectarOpenRouter(){
  marcarOpenRouterOAuth(false);
  storageOpenRouter.remove();
  const campo=$("openRouterKey");if(campo){campo.value="";campo.placeholder="Cole sua chave OpenRouter";}
  campoOpenRouter.atualizar();
  atualizarOAuthOpenRouter("Desconectado. A chave foi apagada deste navegador. Para revogar na sua conta OpenRouter, apague a chave EsteirAI em openrouter.ai/keys.");
}
function limparParametrosOAuthDaUrl(){
  try{
    const url=new URL(window.location.href);
    ["code","state","error","error_description"].forEach(k=>url.searchParams.delete(k));
    window.history.replaceState(null,"",url.pathname+(url.search?url.search:"")+url.hash);
  }catch(e){}
}
async function tratarRetornoOAuthOpenRouter(){
  const params=new URLSearchParams(window.location.search);
  const code=params.get("code");
  const erroRetorno=params.get("error");
  if(erroRetorno){limparParametrosOAuthDaUrl();limparPkceSessao();atualizarOAuthOpenRouter("Conexão com o OpenRouter cancelada ou recusada no OpenRouter. Clique em Conectar com OpenRouter para tentar de novo ou cole a chave manualmente.");return;}
  if(!code){atualizarOAuthOpenRouter();return;}
  const pkce=lerPkceSessao();
  const stateRetorno=params.get("state")||"";
  limparParametrosOAuthDaUrl();
  limparPkceSessao();
  if(!pkce.verifier){
    atualizarOAuthOpenRouter("Recebi um retorno do OpenRouter sem uma conexão iniciada nesta aba, então ignorei por segurança. Clique em Conectar com OpenRouter para tentar de novo.");
    return;
  }
  if(!pkce.state||stateRetorno!==pkce.state){
    atualizarOAuthOpenRouter("A conexão com o OpenRouter foi recusada na conferência de segurança (state diferente). Clique em Conectar com OpenRouter para tentar de novo.");
    return;
  }
  if(pkce.ts&&Date.now()-pkce.ts>10*60*1000){
    atualizarOAuthOpenRouter("A conexão com o OpenRouter expirou antes de concluir. Clique em Conectar com OpenRouter para tentar de novo.");
    return;
  }
  atualizarOAuthOpenRouter("Autorização recebida. Concluindo a conexão com o OpenRouter...");
  try{
    const resp=await fetch("https://openrouter.ai/api/v1/auth/keys",{
      method:"POST",
      headers:{"Content-Type":"application/json","HTTP-Referer":"https://esteirai.github.io/","X-Title":"EsteirAI"},
      body:JSON.stringify({code:code,code_verifier:pkce.verifier,code_challenge_method:"S256"})
    });
    let dados=null;try{dados=await resp.json();}catch(e){}
    if(!resp.ok){
      const detalhe=dados?.error?.message||dados?.message||"";
      throw new Error("o OpenRouter respondeu "+resp.status+(detalhe?": "+detalhe:"."));
    }
    const chave=typeof dados?.key==="string"?dados.key.trim():"";
    if(!chave)throw new Error("o OpenRouter não devolveu a chave criada.");
    const persistiu=storageOpenRouter.set(chave);
    marcarOpenRouterOAuth(true);
    campoOpenRouter.atualizar();
    sincronizarPadraoOpenRouterSeUnico();
    atualizarOAuthOpenRouter(persistiu
      ?"✓ Conectado ao OpenRouter. Já pode iniciar a esteira."
      :"✓ Conectado ao OpenRouter nesta sessão. O navegador bloqueou salvar para a próxima visita.");
    metrica("openrouter_oauth");
  }catch(e){
    atualizarOAuthOpenRouter("Não deu para concluir a conexão com o OpenRouter: "+(e?.message||"erro de rede")+" Tente conectar de novo ou cole a chave manualmente.");
  }
}
$("conectarOpenRouter")?.addEventListener("click",conectarOpenRouter);
$("desconectarOpenRouter")?.addEventListener("click",desconectarOpenRouter);
tratarRetornoOAuthOpenRouter();

/* ---------- Parse JSON resiliente ---------- */
function parseJSON(texto){
  if (!texto) throw new Error("Resposta vazia do Fiscal.");
  let t = String(texto).replace(/```(?:json)?/gi, "").trim();
  try { return JSON.parse(t); } catch(e){}
  const ini = t.indexOf("{"), fim = t.lastIndexOf("}");
  if (ini >= 0 && fim > ini){
    let trecho = t.slice(ini, fim + 1);
    try { return JSON.parse(trecho); } catch(e){}
    trecho = trecho.replace(/,\s*([}\]])/g, "$1").replace(/[\u0000-\u001F]+/g, " ");
    return JSON.parse(trecho);
  }
  throw new Error("O Fiscal não retornou JSON válido. Tente rodar de novo.");
}

/* ---------- Provedores: Gemini e OpenRouter, com fallback ---------- */
function erroComStatus(mensagem,status){const e=new Error(mensagem);e.status=status;return e;}
function statusRetentavel(status){return status===0||status===429||status===404||(status>=500&&status<=599);}
async function chamarGemini(prompt,signal,jsonMode=false,modelo=""){
  const key=chaveGeminiSalva();
  if(!key)throw new Error("Salve sua chave Gemini ou OpenRouter antes de iniciar a esteira.");
  const url="https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(modelo||$("modelo").value)+":generateContent";
  let resp;
  try{
    resp=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{parts:[{text:prompt}]}],...(jsonMode?{generationConfig:{responseMimeType:"application/json",temperature:0.1}}:{})}),signal});
  }catch(e){
    if(e.name==="AbortError")throw e;
    throw erroComStatus("Erro de rede ao falar com a Gemini (0). Confira sua internet e tente de novo.",0);
  }
  if(!resp.ok){
    let detalhe="";try{detalhe=(await resp.json())?.error?.message||"";}catch(e){}
    if(resp.status===400||resp.status===403)throw erroComStatus("Chave Gemini inválida ou sem permissão ("+resp.status+"). Confira a chave no AI Studio. "+detalhe,resp.status);
    if(resp.status===429)throw erroComStatus("Limite de cota Gemini atingido (429). "+detalhe,429);
    if(resp.status===404)throw erroComStatus("Modelo Gemini não encontrado (404): "+(modelo||$("modelo").value)+". "+detalhe,404);
    throw erroComStatus("Erro da API Gemini ("+resp.status+"). "+detalhe,resp.status);
  }
  const data=await resp.json();
  const texto=data?.candidates?.[0]?.content?.parts?.map(x=>x.text||"").join("")||"";
  if(!texto)throw new Error("A Gemini retornou resposta vazia (possível bloqueio de segurança). Reformule o pedido.");
  return texto;
}
async function chamarOpenRouter(prompt,signal,jsonMode=false,modelo=""){
  const key=chaveOpenRouterSalva();
  if(!key)throw new Error("Salve sua chave OpenRouter ou Gemini antes de iniciar a esteira.");
  const modeloFinal=modelo||modeloOpenRouterGeral();
  let resp;
  try{
    resp=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+key,"HTTP-Referer":"https://esteirai.github.io/","X-Title":"EsteirAI"},
      body:JSON.stringify({model:modeloFinal,messages:[{role:"user",content:prompt}],...(jsonMode?{temperature:0.1}:{})}),signal});
  }catch(e){
    if(e.name==="AbortError")throw e;
    throw erroComStatus("Erro de rede ao falar com o OpenRouter (0). Confira sua internet e tente de novo.",0);
  }
  if(!resp.ok){
    let detalhe="";try{const j=await resp.json();detalhe=j?.error?.message||j?.message||"";}catch(e){}
    if(resp.status===401||resp.status===403)throw erroComStatus("Chave OpenRouter inválida ou sem permissão ("+resp.status+"). Confira a chave e o saldo/modelo na sua conta. "+detalhe,resp.status);
    if(resp.status===429)throw erroComStatus("Limite do OpenRouter atingido (429) para "+modeloFinal+". "+detalhe,429);
    if(resp.status===404)throw erroComStatus("Modelo OpenRouter não encontrado (404): "+modeloFinal+". Confira o ID personalizado. "+detalhe,404);
    throw erroComStatus("Erro da API OpenRouter ("+resp.status+"). "+detalhe,resp.status);
  }
  const data=await resp.json();
  const conteudo=data?.choices?.[0]?.message?.content;
  const texto=Array.isArray(conteudo)?conteudo.map(x=>x?.text||"").join(""):String(conteudo||"");
  if(!texto)throw new Error("O OpenRouter retornou resposta vazia para "+modeloFinal+". Reformule o pedido ou troque de modelo.");
  return texto;
}
function modeloOpenRouterGeral(){
  const personalizado=$("modeloOpenRouterPersonalizado")?.value.trim();
  return personalizado||$("modeloOpenRouter")?.value||"openrouter/free";
}

/* ---------- IA por cargo: provedor, modelo e ID personalizado ---------- */
const OPCOES_CARGO=[
 ["padrao","Modelo geral Gemini"],
 ["gemini:gemini-2.5-flash","Gemini: gemini-2.5-flash"],
 ["gemini:gemini-2.5-flash-lite","Gemini: gemini-2.5-flash-lite (rápido)"],
 ["gemini:gemini-2.5-pro","Gemini: gemini-2.5-pro (forte)"],
 ["gemini:gemini-2.0-flash","Gemini: gemini-2.0-flash"],
 ["openrouter:padrao","OpenRouter: modelo geral"],
 ["openrouter:openrouter/free","OpenRouter: openrouter/free (gratuito)"]
];
document.querySelectorAll(".modeloCargo").forEach(sel=>{
  sel.innerHTML=OPCOES_CARGO.map(([v,r])=>'<option value="'+v+'">'+r+"</option>").join("");
  sel.addEventListener("change",()=>{
    cargosEditadosManualmente.add(sel.dataset.cargo);
    if(sel.dataset.cargo==="arquiteto"){
      document.querySelectorAll(".modeloCargo").forEach(outro=>{
        if(outro!==sel&&!cargosEditadosManualmente.has(outro.dataset.cargo))outro.value=sel.value;
      });
    }
  });
});
function aplicarOpenRouterTodos(){
  document.querySelectorAll(".modeloCargo").forEach(sel=>{sel.value="openrouter:padrao";cargosEditadosManualmente.delete(sel.dataset.cargo);});
  const st=$("aplicarOpenRouterStatus");if(st)st.textContent="OpenRouter aplicado aos 4 cargos.";
}
$("aplicarOpenRouterTodos")?.addEventListener("click",aplicarOpenRouterTodos);
function sincronizarPadraoOpenRouterSeUnico(){
  const seletores=[...document.querySelectorAll(".modeloCargo")];
  if(!seletores.length||seletores.some(sel=>!sel.options.length))return;
  if(chaveOpenRouterSalva()&&!chaveGeminiSalva()&&cargosEditadosManualmente.size===0)aplicarOpenRouterTodos();
}
sincronizarPadraoOpenRouterSeUnico();

function escolhaCargo(cargo){
  const sel=document.querySelector('.modeloCargo[data-cargo="'+cargo+'"]');
  const personalizado=document.querySelector('.modeloPersonalizado[data-cargo="'+cargo+'"]')?.value.trim()||"";
  const valor=sel?sel.value:"padrao";
  if(valor==="padrao")return {provedor:"gemini",modelo:personalizado||$("modelo").value,personalizado};
  const corte=valor.indexOf(":");
  const provedor=valor.slice(0,corte),detalhe=valor.slice(corte+1);
  const modelo=personalizado||(detalhe==="padrao"?modeloOpenRouterGeral():detalhe);
  return {provedor,modelo,personalizado};
}
function chaveDoProvedor(provedor){return provedor==="openrouter"?chaveOpenRouterSalva():chaveGeminiSalva();}
function candidatosDoCargo(cargo){
  const escolha=escolhaCargo(cargo);
  const primario={provedor:escolha.provedor,modelo:escolha.modelo};
  const alternativos=[
    {provedor:"gemini",modelo:"gemini-2.5-flash-lite"},
    {provedor:"openrouter",modelo:modeloOpenRouterGeral()},
    {provedor:"gemini",modelo:$("modelo").value},
    {provedor:"openrouter",modelo:"openrouter/free"},
    {provedor:"gemini",modelo:"gemini-2.0-flash"}
  ];
  const vistos=new Set(),lista=[];
  [primario,...alternativos].forEach(c=>{
    const chave=c.provedor+":"+c.modelo;
    if(vistos.has(chave)||!chaveDoProvedor(c.provedor))return;
    vistos.add(chave);lista.push(c);
  });
  /* Primario + no maximo 2 modelos de fallback. */
  return lista.slice(0,3);
}
const ROTULOS_CARGO={arquiteto:"Arquiteto / PM",criador:"Criador / Executor",fiscal:"Fiscal / Auditor QA",empacotador:"Empacotador Final"};
async function chamarCargo(cargo,prompt,signal,jsonMode=false){
  const meuExecId=execIdAtual;
  const candidatos=candidatosDoCargo(cargo);
  if(!candidatos.length)throw new Error("Cole sua chave Gemini ou OpenRouter no topo antes de iniciar a esteira.");
  let ultimoErro=null;
  for(let i=0;i<candidatos.length;i++){
    const c=candidatos[i];
    for(let repeticaoRede=0;repeticaoRede<2;repeticaoRede++){
    const ctrl=new AbortController();
    const abortarExterno=()=>ctrl.abort();
    signal?.addEventListener("abort",abortarExterno,{once:true});
    let estourou=false;
    const timer=setTimeout(()=>{estourou=true;ctrl.abort();},TIMEOUT_CHAMADA_MS);
    try{
      const resultado=c.provedor==="openrouter"
        ? await chamarOpenRouter(prompt,ctrl.signal,jsonMode,c.modelo)
        : await chamarGemini(prompt,ctrl.signal,jsonMode,c.modelo);
      if(meuExecId!==execIdAtual)throw new DOMException("Execução substituída","AbortError");
      return resultado;
    }catch(e){
      if(signal?.aborted||meuExecId!==execIdAtual)throw new DOMException("Cancelado","AbortError");
      if(estourou)e=erroComStatus("Timeout de 90 segundos aguardando "+(c.provedor==="openrouter"?"OpenRouter":"Gemini")+" · "+c.modelo+".",0);
      else if(e.name==="AbortError")throw e;
      ultimoErro=e;
      if(e.status===0&&document.visibilityState==="hidden"&&repeticaoRede===0){
        card("Aguardando você voltar à aba",'<span class="badge amarelo">Pausado</span>',"alerta","<p>A rede caiu com a aba oculta. A esteira espera você voltar e tenta de novo, sem perder o checkpoint.</p>");
        await esperarAbaVisivel(signal);
        continue;
      }
      const temProximo=i<candidatos.length-1;
      if(!temProximo||!statusRetentavel(e.status))throw e;
      const proximo=candidatos[i+1];
      metrica("fallback");
      card("Fallback de modelo: "+ROTULOS_CARGO[cargo],'<span class="badge amarelo">Fallback '+(i+1)+"/2</span>","alerta",
        "<p>"+esc(c.provedor==="openrouter"?"OpenRouter":"Gemini")+" · "+esc(c.modelo)+" "+(e.status===0?"teve erro de rede ou timeout":"respondeu "+esc(String(e.status)))+
        ". Tentando "+esc(proximo.provedor==="openrouter"?"OpenRouter":"Gemini")+" · "+esc(proximo.modelo)+".</p>");
      break;
    }finally{clearTimeout(timer);signal?.removeEventListener("abort",abortarExterno);}
    }
  }
  throw ultimoErro||new Error("Nenhum modelo respondeu.");
}
function contextoReferencia(){
  const texto=$("textoReferencia").value.trim();
  if(!texto)return "";
  const cortado=texto.length>30000?texto.slice(0,30000)+"\n[referência cortada em 30000 caracteres]":texto;
  return "\n\nMaterial de referência do usuário (use como fonte, não invente além dele):\n"+cortado;
}
$("arquivoReferencia").addEventListener("change",async e=>{
  const arq=e.target.files&&e.target.files[0];
  if(!arq)return;
  if(arq.size>2*1024*1024){$("referenciaStatus").textContent="Arquivo acima de 2 MB. Cole só o trecho importante no texto de referência.";return;}
  try{
    const texto=await arq.text();
    if(!texto.trim()){$("referenciaStatus").textContent="Arquivo vazio ou sem texto legível.";return;}
    const atual=$("textoReferencia").value.trim();
    $("textoReferencia").value=(atual?atual+"\n\n":"")+"[Arquivo: "+arq.name+"]\n"+texto;
    $("referenciaStatus").textContent="✓ Referência carregada: "+arq.name+" ("+texto.length+" caracteres).";
  }catch(err){$("referenciaStatus").textContent="Não consegui ler esse arquivo. Cole o texto na caixa abaixo.";}
});
$("limparReferencia").onclick=()=>{$("textoReferencia").value="";$("arquivoReferencia").value="";$("referenciaStatus").textContent="Referência limpa.";};
$("tentativas").addEventListener("change",()=>setCiclo(0));

/* ---------- UI Sala de Guerra ---------- */
function esc(s){ const d = document.createElement("div"); d.textContent = s ?? ""; return d.innerHTML; }
function setCargo(nome, estado){
  document.querySelectorAll(".cargo").forEach(c => {
    if (c.dataset.cargo === nome) c.className = "cargo " + estado;
  });
}
function resetCargos(){ document.querySelectorAll(".cargo").forEach(c => c.className = "cargo"); }
function setCiclo(n){ $("ciclo").textContent = "Ciclo de Revisão: " + n + "/" + tentativasConfig(); }

function card(titulo, badge, classe, corpoHTML){
  const vazio = document.querySelector("#feed .vazio");
  if (vazio) vazio.remove();
  const el = document.createElement("article");
  el.className = "evento " + (classe || "");
  el.innerHTML = "<h3>" + badge + " " + esc(titulo) + "</h3>" + corpoHTML;
  $("feed").appendChild(el);
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  return el;
}
let seqCorpo=0;
function corpoExpansivel(texto){
 const longo=texto.length>900,id="corpo-"+(++seqCorpo);
 return '<div class="corpo'+(longo?" fechado":"")+'" id="'+id+'">'+esc(texto)+"</div>"+
 (longo?'<button type="button" class="expandir" aria-expanded="false" aria-controls="'+id+'">Expandir</button>':"");
}
document.addEventListener("click",e=>{
 const b=e.target.closest(".expandir");if(!b)return;
 const alvo=document.getElementById(b.getAttribute("aria-controls"));if(!alvo)return;
 const fechado=alvo.classList.toggle("fechado");
 b.setAttribute("aria-expanded",String(!fechado));b.textContent=fechado?"Expandir":"Recolher";
});
function cardExecutando(cargo, titulo){
  cardAtual=card(titulo, '<span class="badge amarelo">' + cargo + '</span>', "exec",
    '<p><span class="spinner"></span> EM EXECUÇÃO...</p>');
  return cardAtual;
}
function finalizarCard(el, titulo, badge, classe, corpoHTML){
  if(cardAtual===el)cardAtual=null;
  el.className = "evento " + (classe || "");
  el.innerHTML = "<h3>" + badge + " " + esc(titulo) + "</h3>" + corpoHTML;
}

/* ---------- Fase 6.3+: tempo estimado e arquivo de cada etapa ---------- */
/* FUNCOES_PURAS_TEMPO_ARQUIVOS_INICIO */
function medianaNumeros(valores){
  const v=(valores||[]).filter(n=>Number.isFinite(n)&&n>0).slice().sort((a,b)=>a-b);
  if(!v.length)return null;
  const meio=Math.floor(v.length/2);
  return v.length%2?v[meio]:(v[meio-1]+v[meio])/2;
}
function faixaDeDuracoes(duracoes){
  const v=(duracoes||[]).filter(n=>Number.isFinite(n)&&n>0);
  if(!v.length)return null;
  const med=medianaNumeros(v),min=Math.min(...v),max=Math.max(...v);
  if(v.length===1)return {min:med*0.5,max:med*1.5,mediana:med,amostras:1};
  if(v.length===2)return {min:min*0.8,max:max*1.2,mediana:med,amostras:2};
  return {min:min===max?min*0.8:min,max:min===max?max*1.2:max,mediana:med,amostras:v.length};
}
function sanitizarNomeArquivo(nome,fallback){
  let n=String(nome||"").trim().replace(/\\/g,"/").replace(/^["'`]+|["'`,;:]+$/g,"");
  n=n.replace(/^[a-zA-Z]:\//,"").replace(/^\/+/,"");
  const partes=n.split("/").filter(p=>p&&p!=="."&&p!=="..").map(p=>p.replace(/[<>:"|?*\u0000-\u001f]/g,"-").trim()).filter(Boolean);
  n=partes.join("/");
  if(!n||n.length>180)n=String(fallback||"arquivo.md");
  return n;
}
function extensaoPorLinguagem(lang){
  const mapa={javascript:"js",js:"js",typescript:"ts",ts:"ts",python:"py",py:"py",html:"html",css:"css",json:"json",markdown:"md",md:"md",bash:"sh",sh:"sh",shell:"sh",sql:"sql",php:"php",java:"java",c:"c",cpp:"cpp",csharp:"cs",go:"go",rust:"rs",yaml:"yml",yml:"yml",xml:"xml",csv:"csv",text:"txt",txt:"txt"};
  return mapa[String(lang||"").toLowerCase()]||"txt";
}
function nomeArquivoDetectado(info,antes,conteudo,indice){
  const infoTexto=String(info||"").trim();
  const daInfo=infoTexto.match(/(?:arquivo|filename|file|path)\s*[:=]\s*([^\s]+)/i)||infoTexto.match(/(?:^|\s)([\wÀ-ÿ.-]+(?:\/[\wÀ-ÿ.-]+)+\.[a-z0-9]{1,12}|[\wÀ-ÿ-]+\.[a-z0-9]{1,12})(?:\s|$)/i);
  if(daInfo)return sanitizarNomeArquivo(daInfo[1],"trecho-codigo-"+indice+".txt");
  const primeiras=String(conteudo||"").split("\n").slice(0,4).join("\n");
  const doConteudo=primeiras.match(/(?:arquivo|filename|file|path)\s*[:=]\s*([^\s*]+)/i);
  if(doConteudo)return sanitizarNomeArquivo(doConteudo[1],"trecho-codigo-"+indice+".txt");
  const antesTexto=String(antes||"");
  const ultimoFence=antesTexto.lastIndexOf("\n```");
  const trechoAntes=(ultimoFence>=0?antesTexto.slice(ultimoFence+4):antesTexto).slice(-500);
  const linhas=trechoAntes.split("\n").map(l=>l.trim()).filter(Boolean).slice(-3).reverse();
  for(const linha of linhas){
    const m=linha.match(/(?:arquivo|filename|file|path)\s*[:=]\s*`?([^\s`]+)`?/i)||linha.match(/`([\wÀ-ÿ.-]+(?:\/[\wÀ-ÿ.-]+)*\.[a-z0-9]{1,12})`/i)||linha.match(/^#{1,6}\s+([\wÀ-ÿ.-]+(?:\/[\wÀ-ÿ.-]+)*\.[a-z0-9]{1,12})\s*$/i);
    if(m)return sanitizarNomeArquivo(m[1],"trecho-codigo-"+indice+".txt");
  }
  const lang=(infoTexto.split(/\s+/)[0]||"txt").toLowerCase();
  return "trecho-codigo-"+indice+"."+extensaoPorLinguagem(lang);
}
function extrairArquivosCodigoMarkdown(markdown){
  const texto=String(markdown||"");
  const arquivos=[];
  const regex=/```([^\n`]*)\n([\s\S]*?)(?:\n```|$)/g;
  let m,indice=0;
  while((m=regex.exec(texto))!==null){
    const conteudo=m[2].replace(/\n$/,"");
    if(!conteudo.trim())continue;
    indice++;
    arquivos.push({nome:nomeArquivoDetectado(m[1],texto.slice(0,m.index),conteudo,indice),conteudo:conteudo+"\n",descricao:"Arquivo de código detectado dentro da entrega final"});
  }
  return arquivos;
}
const CRC32_TABELA=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32Bytes(bytes){let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=CRC32_TABELA[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function criarZipStore(arquivos,data){
  const encoder=new TextEncoder();
  const agora=data instanceof Date?data:new Date();
  const horaDos=((agora.getHours()&31)<<11)|((agora.getMinutes()&63)<<5)|((Math.floor(agora.getSeconds()/2))&31);
  const dataDos=(((Math.max(1980,agora.getFullYear())-1980)&127)<<9)|(((agora.getMonth()+1)&15)<<5)|(agora.getDate()&31);
  const partes=[],central=[];
  let offset=0;
  (arquivos||[]).forEach((arq)=>{
    const nomeBytes=encoder.encode(sanitizarNomeArquivo(arq.nome,"arquivo.md"));
    const dados=typeof arq.conteudo==="string"?encoder.encode(arq.conteudo):new Uint8Array(arq.conteudo||[]);
    const crc=crc32Bytes(dados);
    const local=new DataView(new ArrayBuffer(30));
    local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x0800,true);
    local.setUint16(8,0,true);local.setUint16(10,horaDos,true);local.setUint16(12,dataDos,true);
    local.setUint32(14,crc,true);local.setUint32(18,dados.length,true);local.setUint32(22,dados.length,true);
    local.setUint16(26,nomeBytes.length,true);local.setUint16(28,0,true);
    partes.push(new Uint8Array(local.buffer),nomeBytes,dados);
    const cab=new DataView(new ArrayBuffer(46));
    cab.setUint32(0,0x02014b50,true);cab.setUint16(4,20,true);cab.setUint16(6,20,true);cab.setUint16(8,0x0800,true);
    cab.setUint16(10,0,true);cab.setUint16(12,horaDos,true);cab.setUint16(14,dataDos,true);
    cab.setUint32(16,crc,true);cab.setUint32(20,dados.length,true);cab.setUint32(24,dados.length,true);
    cab.setUint16(28,nomeBytes.length,true);cab.setUint32(42,offset,true);
    central.push(new Uint8Array(cab.buffer),nomeBytes);
    offset+=30+nomeBytes.length+dados.length;
  });
  const tamanhoCentral=central.reduce((s,p)=>s+p.length,0);
  const fim=new DataView(new ArrayBuffer(22));
  fim.setUint32(0,0x06054b50,true);
  fim.setUint16(8,(arquivos||[]).length,true);fim.setUint16(10,(arquivos||[]).length,true);
  fim.setUint32(12,tamanhoCentral,true);fim.setUint32(16,offset,true);
  const todas=[...partes,...central,new Uint8Array(fim.buffer)];
  const total=todas.reduce((s,p)=>s+p.length,0);
  const zip=new Uint8Array(total);let pos=0;
  todas.forEach(p=>{zip.set(p,pos);pos+=p.length;});
  return zip;
}
/* FUNCOES_PURAS_TEMPO_ARQUIVOS_FIM */

const CARGOS_TEMPO=["arquiteto","criador","fiscal","empacotador"];
const TEMPOS_KEY="esteirai_tempos_etapas";
let temposMemoria={};
let tempoExec=null;
let tempoInterval=null;
function lerTemposHistorico(){
  try{const v=JSON.parse(localStorage.getItem(TEMPOS_KEY)||"{}");if(v&&typeof v==="object"&&!Array.isArray(v))temposMemoria=v;}catch(e){}
  return temposMemoria;
}
function registrarDuracaoReal(cargo,ms){
  if(!CARGOS_TEMPO.includes(cargo)||!Number.isFinite(ms)||ms<=0)return;
  const hist=lerTemposHistorico();
  hist[cargo]=[...(Array.isArray(hist[cargo])?hist[cargo]:[]),Math.round(ms)].slice(-12);
  temposMemoria=hist;
  try{localStorage.setItem(TEMPOS_KEY,JSON.stringify(hist));}catch(e){}
}
function formatarDuracao(ms){
  if(!Number.isFinite(ms)||ms<0)return "sem base";
  const seg=Math.round(ms/1000);
  if(seg<60)return seg+"s";
  const min=Math.floor(seg/60),resto=seg%60;
  if(min<60)return min+"min"+(resto?" "+resto+"s":"");
  const h=Math.floor(min/60),m=min%60;
  return h+"h"+(m?" "+m+"min":"");
}
function formatarFaixa(faixa){
  if(!faixa)return "sem base ainda";
  if(Math.abs(faixa.max-faixa.min)<1000)return "cerca de "+formatarDuracao(faixa.mediana||faixa.min);
  return formatarDuracao(faixa.min)+" a "+formatarDuracao(faixa.max);
}
function formatarHoraPrevista(faixaRestante){
  if(!faixaRestante)return "";
  const fmt=ms=>new Date(Date.now()+Math.max(0,ms)).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
  return Math.abs(faixaRestante.max-faixaRestante.min)<60000?fmt(faixaRestante.min):fmt(faixaRestante.min)+" a "+fmt(faixaRestante.max);
}
function estimativaCargo(cargo){
  if(tempoExec?.demo){
    const base={arquiteto:900,criador:900,fiscal:900,empacotador:800}[cargo];
    return {min:base,max:base,mediana:base,amostras:0,fonte:"simulação da demo"};
  }
  const hist=lerTemposHistorico()[cargo];
  const faixaHist=faixaDeDuracoes(Array.isArray(hist)?hist:[]);
  if(faixaHist)return {...faixaHist,fonte:"histórico real deste navegador ("+faixaHist.amostras+" medição"+(faixaHist.amostras>1?"ões":"")+")"};
  const medidas=tempoExec?CARGOS_TEMPO.flatMap(c=>tempoExec.duracoes[c]||[]):[];
  const med=medianaNumeros(medidas);
  if(med)return {min:med*0.5,max:med*2,mediana:med,amostras:medidas.length,fonte:"faixa aproximada pelas etapas já medidas nesta execução"};
  return null;
}
function ocorrenciasRestantesTempo(){
  if(!tempoExec||tempoExec.status!=="rodando")return {melhor:[],extras:[]};
  const t=tempoExec.tentativaAtual||1,max=tempoExec.maxTentativas||3;
  let melhor=[];
  if(tempoExec.fase==="arquiteto")melhor=["arquiteto","criador","fiscal","empacotador"];
  else if(tempoExec.fase==="criador")melhor=["criador","fiscal","empacotador"];
  else if(tempoExec.fase==="fiscal")melhor=["fiscal","empacotador"];
  else if(tempoExec.fase==="empacotador")melhor=["empacotador"];
  const ciclosExtras=Math.max(0,max-t);
  const extras=[];
  for(let i=0;i<ciclosExtras;i++)extras.push("criador","fiscal");
  return {melhor,extras};
}
function faixaRestanteOcorrencias(ocorrencias){
  if(!ocorrencias.length)return {min:0,max:0,mediana:0};
  let min=0,max=0,mediana=0,descontoAplicado=false;
  for(const cargo of ocorrencias){
    const faixa=estimativaCargo(cargo);
    if(!faixa)return null;
    let desconto=0;
    if(!descontoAplicado&&tempoExec?.ativa&&tempoExec.etapaAtual===cargo){
      desconto=Math.max(0,Date.now()-tempoExec.inicioEtapa);
      descontoAplicado=true;
    }
    min+=Math.max(0,faixa.min-desconto);
    max+=Math.max(0,faixa.max-desconto);
    mediana+=Math.max(0,faixa.mediana-desconto);
  }
  return {min,max,mediana};
}
function renderTempo(){
  const box=$("tempoEtapas"),status=$("tempoStatus"),total=$("tempoTotal");
  if(!box||!status||!total)return;
  const rodando=tempoExec?.status==="rodando";
  const decorrido=tempoExec?Math.max(0,(tempoExec.fim||Date.now())-tempoExec.inicio):0;
  if(!tempoExec)status.textContent="Sem execução ainda. Estimativas abaixo usam histórico real, se houver.";
  else if(rodando)status.textContent="Rodando há "+formatarDuracao(decorrido)+(tempoExec.demo?" (demo)":"")+".";
  else status.textContent="Última execução: "+tempoExec.status+" em "+formatarDuracao(decorrido)+".";

  const {melhor,extras}=ocorrenciasRestantesTempo();
  box.innerHTML="";
  CARGOS_TEMPO.forEach(cargo=>{
    const faixa=estimativaCargo(cargo);
    const duracoes=tempoExec?.duracoes[cargo]||[];
    const medido=duracoes.reduce((s,n)=>s+n,0);
    const ativa=rodando&&tempoExec.ativa&&tempoExec.etapaAtual===cargo;
    const decorridoEtapa=ativa?Math.max(0,Date.now()-tempoExec.inicioEtapa):0;
    const reaproveitada=tempoExec?.reaproveitadas?.includes(cargo);
    let estado="aguardando",classe="";
    if(ativa){estado="rodando há "+formatarDuracao(decorridoEtapa);classe="ativo";}
    else if(duracoes.length){estado="concluída em "+formatarDuracao(medido)+(duracoes.length>1?" ("+duracoes.length+" vezes)":"");classe="ok";}
    else if(reaproveitada){estado="reaproveitada do rascunho salvo";classe="ok";}
    else if(tempoExec&&tempoExec.status!=="rodando")estado="não executada nesta rodada";

    let restanteTexto="";
    if(rodando&&melhor.includes(cargo)){
      const ateCargo=melhor.slice(0,melhor.indexOf(cargo)+1);
      const faixaAte=faixaRestanteOcorrencias(ateCargo);
      if(ativa&&faixa&&decorridoEtapa>faixa.max)restanteTexto="Passou da faixa estimada e continua rodando. Sem chute novo até responder.";
      else if(faixaAte)restanteTexto="Fica pronta em "+formatarFaixa(faixaAte)+" (por volta de "+formatarHoraPrevista(faixaAte)+"), se aprovar neste ciclo.";
      else restanteTexto="Previsão aparece depois da primeira etapa medida ou com histórico salvo.";
    }
    const div=document.createElement("div");
    div.className="tempoEtapa "+classe;
    const titulo=document.createElement("b");titulo.textContent=ROTULOS_CARGO[cargo];
    const linhaEstado=document.createElement("small");linhaEstado.textContent="Estado: "+estado;
    const linhaEstimativa=document.createElement("small");
    linhaEstimativa.textContent="Estimativa por vez: "+formatarFaixa(faixa)+(faixa?" · "+faixa.fonte:" · sem histórico real ainda");
    div.append(titulo,linhaEstado,linhaEstimativa);
    if(restanteTexto){const linha=document.createElement("small");linha.textContent=restanteTexto;div.appendChild(linha);}
    box.appendChild(div);
  });

  if(!tempoExec){
    const faixas=CARGOS_TEMPO.map(estimativaCargo);
    total.textContent=faixas.every(Boolean)
      ? "Total típico de 1 ciclo, pelo histórico: "+formatarFaixa({min:faixas.reduce((s,f)=>s+f.min,0),max:faixas.reduce((s,f)=>s+f.max,0),mediana:faixas.reduce((s,f)=>s+f.mediana,0)})+". Ciclos extras de correção somam Criador + Fiscal de novo."
      : "Total ainda sem base: rode uma esteira para medir tempos reais neste navegador.";
    return;
  }
  if(!rodando){
    total.textContent="Tempo total medido: "+formatarDuracao(decorrido)+".";
    return;
  }
  const faixaMelhor=faixaRestanteOcorrencias(melhor);
  const faixaExtras=faixaRestanteOcorrencias(extras);
  if(!faixaMelhor){
    total.textContent="Total: rodando há "+formatarDuracao(decorrido)+". Estimativa do restante aparece após a primeira etapa medida. Cada chamada tem limite de 90s, mas fallback e correções podem somar mais.";
    return;
  }
  const totalMelhor={min:decorrido+faixaMelhor.min,max:decorrido+faixaMelhor.max,mediana:decorrido+faixaMelhor.mediana};
  let texto="Total estimado se aprovar neste ciclo: "+formatarFaixa(totalMelhor)+" (pronto por volta de "+formatarHoraPrevista(faixaMelhor)+").";
  if(extras.length&&faixaExtras){
    const totalPior={min:totalMelhor.min+faixaExtras.min,max:totalMelhor.max+faixaExtras.max,mediana:totalMelhor.mediana+faixaExtras.mediana};
    texto+=" Se usar todas as tentativas restantes: "+formatarFaixa(totalPior)+".";
  }
  total.textContent=texto;
}
function iniciarTempoEsteira(opcoes={}){
  clearInterval(tempoInterval);
  tempoExec={
    inicio:Date.now(),fim:null,status:"rodando",demo:Boolean(opcoes.demo),
    maxTentativas:opcoes.maxTentativas||3,tentativaAtual:opcoes.tentativaInicial||1,
    fase:"arquiteto",etapaAtual:null,inicioEtapa:null,ativa:false,
    duracoes:{arquiteto:[],criador:[],fiscal:[],empacotador:[]},reaproveitadas:[]
  };
  tempoInterval=setInterval(renderTempo,1000);
  renderTempo();
}
function marcarEtapaTempo(cargo,tentativa){
  if(!tempoExec||tempoExec.status!=="rodando")return;
  tempoExec.fase=cargo;tempoExec.etapaAtual=cargo;tempoExec.inicioEtapa=Date.now();tempoExec.ativa=true;
  if(tentativa)tempoExec.tentativaAtual=tentativa;
  renderTempo();
}
function concluirEtapaTempo(cargo,opcoes={}){
  if(!tempoExec)return;
  if(opcoes.reaproveitada&&!tempoExec.reaproveitadas.includes(cargo))tempoExec.reaproveitadas.push(cargo);
  else if(tempoExec.etapaAtual===cargo&&tempoExec.inicioEtapa){
    const ms=Math.max(0,Date.now()-tempoExec.inicioEtapa);
    tempoExec.duracoes[cargo].push(ms);
    if(!tempoExec.demo)registrarDuracaoReal(cargo,ms);
  }
  tempoExec.ativa=false;tempoExec.inicioEtapa=null;
  if(cargo==="arquiteto")tempoExec.fase="criador";
  else if(cargo==="criador")tempoExec.fase="fiscal";
  else if(cargo==="fiscal")tempoExec.fase="empacotador";
  else if(cargo==="empacotador")tempoExec.fase="fim";
  renderTempo();
}
function finalizarTempoEsteira(status){
  if(!tempoExec||tempoExec.status!=="rodando")return;
  if(tempoExec.ativa&&tempoExec.etapaAtual&&tempoExec.inicioEtapa&&status!=="concluída"){
    const ms=Math.max(0,Date.now()-tempoExec.inicioEtapa);
    tempoExec.duracoes[tempoExec.etapaAtual].push(ms);
  }
  tempoExec.status=status;tempoExec.fim=Date.now();tempoExec.ativa=false;
  clearInterval(tempoInterval);tempoInterval=null;
  renderTempo();
}

/* Artefatos: arquivo de cada etapa, consumido pela próxima e baixável na UI. */
let artefatosEtapas=[];
let seqArtefato=0;
function tamanhoTexto(texto){return new TextEncoder().encode(String(texto||"")).length;}
function formatarTamanho(bytes){
  if(bytes<1024)return bytes+" B";
  if(bytes<1024*1024)return (bytes/1024).toFixed(1).replace(".",",")+" KB";
  return (bytes/(1024*1024)).toFixed(1).replace(".",",")+" MB";
}
function limparArtefatosEtapas(){artefatosEtapas=[];renderArquivosEtapas();}
function registrarArtefato(nome,conteudo,descricao,cargo){
  const nomeLimpo=sanitizarNomeArquivo(nome,"arquivo.md");
  const existente=artefatosEtapas.findIndex(a=>a.nome===nomeLimpo);
  const artefato={id:existente>=0?artefatosEtapas[existente].id:"artefato-"+(++seqArtefato),nome:nomeLimpo,conteudo:String(conteudo||""),descricao:descricao||"Arquivo da esteira",cargo:cargo||""};
  if(existente>=0)artefatosEtapas[existente]=artefato;else artefatosEtapas.push(artefato);
  renderArquivosEtapas();
  return artefato;
}
function baixarBlob(nome,blob){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=sanitizarNomeArquivo(nome,"arquivo.md");
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  metrica("exportacao");
}
function baixarArtefato(artefato){
  const tipo=artefato.nome.endsWith(".json")?"application/json;charset=utf-8":"text/markdown;charset=utf-8";
  baixarBlob(artefato.nome,new Blob([artefato.conteudo],{type:tipo}));
}
function arquivosUnicos(arquivos){
  const vistos=new Map(),saida=[];
  (arquivos||[]).forEach(arq=>{
    let nome=sanitizarNomeArquivo(arq.nome,"arquivo.md");
    if(vistos.has(nome)){
      const n=vistos.get(nome)+1;vistos.set(nome,n);
      const ponto=nome.lastIndexOf(".");
      nome=ponto>0?nome.slice(0,ponto)+"-"+n+nome.slice(ponto):nome+"-"+n;
    }else vistos.set(nome,1);
    saida.push({...arq,nome});
  });
  return saida;
}
function baixarZipArquivos(arquivos,nomeZip){
  const unicos=arquivosUnicos(arquivos);
  if(!unicos.length)return;
  baixarBlob(nomeZip||"esteirai-pacote-final.zip",new Blob([criarZipStore(unicos)],{type:"application/zip"}));
}
function baixarPacoteMdArquivos(arquivos){
  const unicos=arquivosUnicos(arquivos);
  if(!unicos.length)return;
  const pacote=["# Pacote EsteirAI","","Arquivos gerados pela esteira, reunidos em um único Markdown.","","## Índice","",...unicos.map(a=>"- `"+a.nome+"`"),""];
  unicos.forEach(a=>{pacote.push("---","","## Arquivo: `"+a.nome+"`","",a.conteudo,"");});
  baixarBlob("esteirai-pacote-unico.md",new Blob([pacote.join("\n")],{type:"text/markdown;charset=utf-8"}));
}
function renderListaArquivos(box,arquivos){
  if(!box)return;
  box.innerHTML="";
  if(!arquivos.length){box.innerHTML='<p class="muted">Nenhum arquivo gerado ainda.</p>';return;}
  arquivosUnicos(arquivos).forEach(arq=>{
    const item=document.createElement("div");item.className="arquivoItem";
    const info=document.createElement("div");
    const nome=document.createElement("b");nome.textContent=arq.nome;
    const desc=document.createElement("small");desc.textContent=(arq.descricao||"Arquivo da esteira")+" · "+formatarTamanho(tamanhoTexto(arq.conteudo));
    info.append(nome,desc);
    const botao=document.createElement("button");botao.type="button";botao.className="btn ghost";botao.textContent="Baixar";
    botao.onclick=()=>baixarArtefato(arq);
    item.append(info,botao);box.appendChild(item);
  });
}
function renderArquivosEtapas(){
  const card=$("arquivosCard"),box=$("arquivosEtapas"),status=$("arquivosStatus");
  if(!card||!box)return;
  card.hidden=!artefatosEtapas.length;
  if(status)status.textContent=artefatosEtapas.length?artefatosEtapas.length+" arquivo(s) pronto(s)":"";
  renderListaArquivos(box,artefatosEtapas);
}
function artefatoCardHTML(artefato){
  if(!artefato)return "";
  return '<div class="artefatoCard"><div><b>Arquivo desta etapa: '+esc(artefato.nome)+'</b><small>'+esc(artefato.descricao)+' · '+formatarTamanho(tamanhoTexto(artefato.conteudo))+'</small></div><button type="button" class="btn ghost baixarArtefato" data-artefato-id="'+esc(artefato.id)+'">Baixar '+esc(artefato.nome)+'</button></div>';
}
document.addEventListener("click",e=>{
  const b=e.target.closest(".baixarArtefato");if(!b)return;
  const artefato=artefatosEtapas.find(a=>a.id===b.dataset.artefatoId);
  if(artefato)baixarArtefato(artefato);
});
$("baixarZipEtapas")?.addEventListener("click",()=>baixarZipArquivos(arquivosFinaisAtuais(),"esteirai-pacote-final.zip"));
$("baixarPacoteMdEtapas")?.addEventListener("click",()=>baixarPacoteMdArquivos(arquivosFinaisAtuais()));
renderTempo();renderArquivosEtapas();


function validarFiscal(f,quantidadeEsperada){
 if(!f||typeof f!=="object"||Array.isArray(f))throw new Error("Fiscal sem objeto.");
 const nota=Number(f.nota);
 if(!Number.isFinite(nota)||nota<0||nota>100)throw new Error("Nota inválida.");
 if(!Number.isInteger(quantidadeEsperada)||quantidadeEsperada<3||quantidadeEsperada>15)throw new Error("Quantidade esperada de critérios inválida.");
 if(!Array.isArray(f.checklist)||f.checklist.length!==quantidadeEsperada)throw new Error("Checklist precisa ter exatamente "+quantidadeEsperada+" itens.");
 const checklist=f.checklist.map((i,idx)=>{
   if(!i||typeof i.criterio!=="string"||!i.criterio.trim()||typeof i.passou!=="boolean"||typeof i.obs!=="string"||!i.obs.trim())throw new Error("Item "+(idx+1)+" do checklist incompleto.");
   return {criterio:i.criterio.trim(),passou:i.passou,obs:i.obs.trim()};
 });
 const todos=checklist.every(i=>i.passou);
 let feedback=typeof f.feedback_correcao==="string"?f.feedback_correcao.trim():"";
 if((nota<100||!todos)&&!feedback){
   const falhos=checklist.filter(i=>!i.passou);
   feedback=falhos.length?falhos.map(i=>"Corrija: "+i.criterio+". "+i.obs).join(" "):"Revise o entregável até atender integralmente os "+quantidadeEsperada+" critérios.";
 }
 return {nota:Math.round(nota),aprovado:f.aprovado===true&&nota===100&&todos,checklist,feedback_correcao:feedback};
}
/* ---------- Pipeline ---------- */
function acoesRecuperacaoHTML(){
 return '<div class="row"><button type="button" class="btn ghost acaoTrocarIA">Trocar IA</button><button type="button" class="btn acaoReiniciar">Reiniciar esteira</button>'+(lerCheckpoint()?'<button type="button" class="btn primary acaoRetomar">Retomar de onde parou</button>':"")+"</div>";
}
document.addEventListener("click",e=>{
 if(e.target.closest(".acaoTrocarIA"))document.querySelector(".chaves")?.scrollIntoView({behavior:"smooth"});
 if(e.target.closest(".acaoReiniciar"))$("iniciar").click();
 if(e.target.closest(".acaoRetomar"))retomarCheckpoint();
});
function liberarBotoesImediato(){$("iniciar").disabled=false;$("demo").disabled=false;$("cancelar").disabled=true;setCiclo(0);}
$("cancelar").onclick = () => {
  const eraDemo=demoRodando;
  execIdAtual++;
  if(controller)controller.abort();
  controller=null;
  liberarWakeLock();
  finalizarTempoEsteira("cancelada");
  if(cardAtual)finalizarCard(cardAtual,eraDemo?"Demo interrompida":"Execução interrompida",'<span class="badge amarelo">Parado</span>',"alerta","<p>Spinner encerrado.</p>");
  liberarBotoesImediato();
  resetCargos();
  if(!eraDemo)card("Esteira cancelada pelo usuário",'<span class="badge amarelo">Cancelado</span>',"alerta","<p>Execução interrompida na hora, sem precisar recarregar a página. O checkpoint ficou salvo.</p>"+acoesRecuperacaoHTML());
};
function retomarCheckpoint(){
  const cp=lerCheckpoint();if(!cp)return;
  $("pedido").value=cp.pedido||"";$("template").value=cp.templateValor||"plano";
  $("regrasArquiteto").value=cp.regrasLivres||"";$("textoReferencia").value=cp.referenciaTexto||"";
  if(cp.tentativas)$("tentativas").value=String(cp.tentativas);
  $("qtdRegras").value=cp.qtdSelecionada?String(cp.qtdSelecionada):"automatico";
  document.querySelectorAll(".criterioExtra").forEach((el,i)=>el.value=(cp.criteriosExtras||[])[i]||"");
  retomadaPendente=cp;
  $("iniciar").click();
}
$("retomarCheckpoint")?.addEventListener("click",retomarCheckpoint);
$("descartarCheckpoint")?.addEventListener("click",()=>{apagarCheckpoint();});
renderCheckpoint();


$("iniciar").onclick = async () => {
  const pedido = $("pedido").value.trim();
  $("erro").textContent = "";
  capturarChavesDigitadas();
  if (!temAlgumaChave()){ $("erro").textContent = "Conecte o OpenRouter ou cole sua chave Gemini/OpenRouter no topo para iniciar. A demo roda sem chave."; return; }
  if (!pedido){ $("erro").textContent = "Descreva o que você quer criar."; return; }

  const criteriosExtras=[...document.querySelectorAll(".criterioExtra")].map(i=>i.value.trim()).filter(Boolean).slice(0,3);
  const regrasLivres=$("regrasArquiteto").value.trim();
  const referencia=contextoReferencia();
  const maxTentativas=tentativasConfig();
  const qtdSelecionada=qtdRegrasConfig();
  const metaBase={modo:(chaveGeminiSalva()&&chaveOpenRouterSalva()?"BYOK Gemini + OpenRouter":chaveOpenRouterSalva()?(openRouterConectadoOAuth()?"OpenRouter conectado (OAuth)":"BYOK OpenRouter"):"BYOK Gemini"),tentativas:maxTentativas,qtdRegras:qtdSelecionada||"automático",temReferencia:Boolean(referencia)};
  const templateNome = $("template").selectedOptions[0].textContent;
  const templateGuia = TEMPLATES[$("template").value];
  metrica("inicio");
  const retomada=retomadaPendente;retomadaPendente=null;
  const meuExecId=++execIdAtual;
  controller = new AbortController();
  ativarWakeLock();
  const signal = controller.signal;
  $("iniciar").disabled = true; $("demo").disabled = true;
  $("cancelar").disabled = false;
  $("entregaCard").hidden = true;
  $("feed").innerHTML = "";
  resetCargos(); setCiclo(0);
  limparArtefatosEtapas();entregaFinal="";metaAtual=null;
  iniciarTempoEsteira({maxTentativas,tentativaInicial:retomada?.tentativa||1});
  if(retomada?.plano)registrarArtefato("plano.md",retomada.plano,"Plano e critérios do Arquiteto, reaproveitado do rascunho salvo","arquiteto");
  const versaoReaproveitada=(retomada?.etapa==="criador"&&(retomada.tentativa||1)>1)?retomada.tentativa-1:(retomada?.tentativa||1);
  if(retomada?.entregavel)registrarArtefato("rascunho-v"+versaoReaproveitada+".md",retomada.entregavel,"Rascunho do Criador, reaproveitado do rascunho salvo","criador");
  if(retomada?.feedback)registrarArtefato("relatorio-fiscal-v"+versaoReaproveitada+".md","# Relatório do Fiscal\n\n- Nota registrada: "+(retomada.nota||0)+"/100\n\n## Correção exigida\n\n"+retomada.feedback+"\n","Relatório do Fiscal reaproveitado do rascunho salvo","fiscal");
  if(retomada?.etapa==="empacotador"){tempoExec.reaproveitadas.push("criador","fiscal");renderTempo();}

  const baseCheckpoint={pedido,templateValor:$("template").value,criteriosExtras,regrasLivres,referenciaTexto:$("textoReferencia").value,tentativas:maxTentativas,qtdSelecionada};
  salvarCheckpoint({...baseCheckpoint,etapa:retomada?.etapa||"arquiteto",plano:retomada?.plano||"",qtdRegras:retomada?.qtdRegras||null,entregavel:retomada?.entregavel||"",feedback:retomada?.feedback||"",tentativa:retomada?.tentativa||1,nota:retomada?.nota||0});
  try {
    /* Cargo 1: Arquiteto */
    setCargo("arquiteto", "ativo");
    marcarEtapaTempo("arquiteto",retomada?.tentativa||1);
    let el = cardExecutando("Arquiteto / PM", "Montando plano e critérios");
    const instrucaoQtd=qtdSelecionada
      ? "Use exatamente "+qtdSelecionada+" critérios, nem mais nem menos."
      : "Escolha automaticamente a quantidade ideal de critérios conforme a complexidade do pedido, entre 3 e 15: pedido simples pede menos, pedido complexo pede mais.";
    const promptArquiteto=
      "Você é o Arquiteto/PM de uma esteira de IAs. Template: " + templateNome + ". Guia do template: " + templateGuia +
      "\n\nPedido do usuário:\n" + pedido + referencia +
      (regrasLivres?"\n\nRegras livres do usuário para você, Arquiteto, com prioridade máxima no plano e nos critérios, sem quebrar a quantidade de critérios auditáveis definida abaixo:\n"+regrasLivres:"") +
      "\n\nQuantidade de regras/critérios: " + instrucaoQtd +
      "\nComece a resposta obrigatoriamente com a primeira linha no formato exato QUANTIDADE_CRITERIOS: N, trocando N pela quantidade escolhida ou travada." +
      "\n\nRetorne em português: 1) Plano estruturado do entregável (seções e o que cada uma deve conter). " +
      "2) Exatamente N critérios objetivos e mensuráveis de aprovação, numerados de 1 até N, cada um verificável sem subjetividade. " +
      (criteriosExtras.length?"Incorpore obrigatoriamente estes critérios extras do usuário dentro dos N critérios oficiais, sem criar item além de N: "+criteriosExtras.join(" | ")+". ":"") +
      "Não gere o entregável, só o plano e os critérios.";
    let plano=retomada?.plano||"",qtdRegras=retomada?.qtdRegras||null,erroArquiteto=null;
    for(let ra=1;ra<=(plano&&qtdRegras?0:2);ra++){
      try{
        plano=await chamarCargo("arquiteto",promptArquiteto+(ra>1?"\n\nA resposta anterior era inválida. Retorne o plano completo começando com QUANTIDADE_CRITERIOS: N, com N entre 3 e 15"+(qtdSelecionada?" e exatamente "+qtdSelecionada:"")+", seguido de exatamente N critérios numerados.":""),signal);
        qtdRegras=extrairQtdRegras(plano,qtdSelecionada);break;
      }catch(e){if(e.name==="AbortError")throw e;erroArquiteto=e;}
    }
    if(!qtdRegras)throw new Error("Arquiteto não definiu uma quantidade válida de critérios duas vezes. "+(erroArquiteto?.message||""));
    metaBase.qtdRegras=qtdRegras;
    salvarCheckpoint({...baseCheckpoint,etapa:"criador",plano,qtdRegras,tentativa:retomada?.tentativa||1,entregavel:retomada?.entregavel||"",feedback:retomada?.feedback||"",nota:retomada?.nota||0});
    const artefatoPlano=registrarArtefato("plano.md",plano,"Plano e "+qtdRegras+" critérios do Arquiteto, consumido pelo Criador e pelo Fiscal","arquiteto");
    concluirEtapaTempo("arquiteto",{reaproveitada:Boolean(retomada?.plano&&retomada?.qtdRegras)});
    finalizarCard(el, "Plano + "+qtdRegras+" critérios de aprovação", '<span class="badge">Arquiteto / PM</span>', "", corpoExpansivel(plano)+artefatoCardHTML(artefatoPlano));
    setCargo("arquiteto", "ok");

    let entregavel = retomada?.entregavel||"", feedback = retomada?.feedback||"", aprovado = retomada?.etapa==="empacotador", nota = retomada?.nota||0;
    const tentativaInicial=retomada?.tentativa||1;
    for (let tentativa = tentativaInicial; tentativa <= maxTentativas && !aprovado; tentativa++){
      setCiclo(tentativa);

      /* Cargo 2: Criador */
      setCargo("criador", "ativo"); setCargo("fiscal", "");
      marcarEtapaTempo("criador",tentativa);
      el = cardExecutando("Criador / Executor", tentativa === 1 ? "Gerando entregável" : "Corrigindo (tentativa " + tentativa + ")");
      const promptCriador =
        "Você é o Criador/Executor de uma esteira de IAs. Template: " + templateNome + ". Guia: " + templateGuia +
        "\n\nPedido do usuário:\n" + pedido + referencia +
        "\n\nPlano e critérios do Arquiteto:\n" + plano +
        (tentativa > 1
          ? "\n\nVERSÃO ANTERIOR REPROVADA:\n" + entregavel +
            "\n\nFEEDBACK EXATO DO FISCAL (corrija tudo, item a item, sem regredir o que já passava):\n" + feedback
          : "") +
        "\n\nGere o entregável COMPLETO em português, pronto para uso, atendendo todos os "+qtdRegras+" critérios. Sem comentários de bastidores.";
      if(!(retomada?.etapa==="fiscal"&&tentativa===tentativaInicial&&entregavel))entregavel = await chamarCargo("criador", promptCriador, signal);
      salvarCheckpoint({...baseCheckpoint,etapa:"fiscal",plano,qtdRegras,tentativa,entregavel,feedback,nota});
      const artefatoRascunho=registrarArtefato("rascunho-v"+tentativa+".md",entregavel,"Rascunho v"+tentativa+" do Criador, consumido pelo Fiscal","criador");
      concluirEtapaTempo("criador",{reaproveitada:Boolean(retomada?.etapa==="fiscal"&&tentativa===tentativaInicial&&retomada?.entregavel)});
      finalizarCard(el, "Entregável v" + tentativa, '<span class="badge">Criador / Executor</span>', "", corpoExpansivel(entregavel)+artefatoCardHTML(artefatoRascunho));
      setCargo("criador", "ok");

      /* Cargo 3: Fiscal */
      setCargo("fiscal", "ativo");
      marcarEtapaTempo("fiscal",tentativa);
      el = cardExecutando("Fiscal / Auditor QA", "Auditando contra os "+qtdRegras+" critérios");
      const promptFiscal=
        "Você é o Fiscal/Auditor QA rigoroso de uma esteira de IAs. Avalie o entregável contra os "+qtdRegras+" critérios do plano. " +
        "Só aprove com nota 100 se TODOS os critérios passarem de verdade. Seja exigente, mas justo e objetivo.\n\n" +
        "Plano e critérios:\n" + plano + "\n\nEntregável:\n" + entregavel +
        '\n\nResponda ESTRITAMENTE com JSON válido, sem markdown, sem texto fora do JSON, neste formato exato:\n' +
        '{"nota":0,"aprovado":false,"checklist":[{"criterio":"Nome do critério","passou":true,"obs":"Justificativa curta"}],"feedback_correcao":"Instruções exatas do que corrigir"}' +
        "\nO checklist deve ter exatamente "+qtdRegras+" itens, um por critério, todos preenchidos. nota de 0 a 100. aprovado só true se nota for 100 e os "+qtdRegras+" passarem.";
      let fiscal=null,erroFiscal=null;
      for(let rf=1;rf<=2;rf++){
        try{
          const respFiscal=await chamarCargo("fiscal",promptFiscal+(rf>1?"\n\nA resposta anterior era inválida. Retorne somente o JSON válido com exatamente "+qtdRegras+" itens completos, um para cada critério, sem markdown e sem texto fora do JSON.":""),signal,true);
          fiscal=validarFiscal(parseJSON(respFiscal),qtdRegras);break;
        }catch(e){if(e.name==="AbortError")throw e;erroFiscal=e;}
      }
      if(!fiscal)throw new Error("Fiscal retornou avaliação inválida duas vezes. "+(erroFiscal?.message||""));
      nota=fiscal.nota;
      aprovado=fiscal.aprovado;
      feedback=fiscal.feedback_correcao;
      salvarCheckpoint({...baseCheckpoint,etapa:aprovado?"empacotador":(tentativa<maxTentativas?"criador":"limite"),plano,qtdRegras,tentativa:aprovado?tentativa:tentativa+1,entregavel,feedback,nota});
      const checklistHTML = '<ul class="checklist">' + fiscal.checklist.map(i =>
        "<li><span class=\"" + (i.passou ? "passou\">✓" : "falhou\">✗") + "</span> " + esc(i.criterio) +
        "<small>" + esc(i.obs) + "</small></li>").join("") + "</ul>" +
        (feedback && !aprovado ? "<p><b>Correção exigida:</b> " + esc(feedback) + "</p>" : "");

      const relatorioFiscal="# Relatório do Fiscal v"+tentativa+"\n\n- Nota: "+nota+"/100\n- Aprovado: "+(aprovado?"sim":"não")+"\n- Critérios auditados: "+qtdRegras+"\n\n## Checklist\n\n"+fiscal.checklist.map((i,idx)=>(idx+1)+". ["+(i.passou?"x":" ")+"] "+i.criterio+": "+i.obs).join("\n")+"\n\n## Correção exigida\n\n"+(feedback||"Nenhuma. Entrega aprovada.")+"\n";
      const artefatoFiscal=registrarArtefato("relatorio-fiscal-v"+tentativa+".md",relatorioFiscal,"Relatório e nota "+nota+"/100 do Fiscal, consumido pelo Criador na correção","fiscal");
      registrarArtefato("nota-fiscal-v"+tentativa+".json",JSON.stringify(fiscal,null,2)+"\n","Nota e checklist do Fiscal em JSON","fiscal");
      concluirEtapaTempo("fiscal");
      const checklistComArtefato=checklistHTML+artefatoCardHTML(artefatoFiscal);
      if (aprovado){
        finalizarCard(el, "APROVADO 100%", '<span class="badge verde">Fiscal / Auditor QA</span> <span class="nota">' + nota + "/100</span>", "aprovado", checklistComArtefato);
        setCargo("fiscal", "ok");
        break;
      }
      finalizarCard(el, tentativa===maxTentativas?"REPROVADO (Nota "+nota+"/100) - Limite atingido":"REPROVADO (Nota " + nota + "/100) - Devolvido ao Criador",
        '<span class="badge vermelho">Fiscal / Auditor QA</span> <span class="nota">' + nota + "/100</span>", "reprovado", checklistComArtefato);
      setCargo("fiscal", "falhou");
      if (tentativa === maxTentativas){
        card("Limite de tentativas atingido: Intervenção Humana Necessária",
          '<span class="badge amarelo">Alerta</span>', "alerta",
          "<p>Foram " + maxTentativas + " tentativas sem bater 100 (última nota " + nota + "/100). " +
          "A última versão foi liberada abaixo para você revisar e ajustar na mão ou rodar de novo com pedido mais detalhado.</p>");
        registrarArtefato("entrega-parcial.md",entregavel,"Última versão liberada sem bater 100, para revisão humana","empacotador");
        finalizarTempoEsteira("limite de tentativas atingido");
        mostrarEntrega(entregavel,{template:templateNome,nota,pedido,criteriosExtras,...metaBase});
        apagarCheckpoint();
        return;
      }
    }

    /* Cargo 4: Empacotador (só com 100) */
    setCargo("empacotador", "ativo");
    marcarEtapaTempo("empacotador",tempoExec?.tentativaAtual||tentativaInicial);
    el = cardExecutando("Empacotador Final", "Formatando entrega em Markdown");
    const final = await chamarCargo("empacotador",
      "Você é o Empacotador Final. Formate o entregável aprovado abaixo como Markdown profissional e limpo, " +
      "com título, subtítulos, listas e tabelas quando ajudar. Não altere o conteúdo, não adicione comentários de bastidores, " +
      "não mencione critérios nem fiscalização. Entregue só o Markdown final.\n\n" + entregavel, signal);
    const artefatoFinal=registrarArtefato("entrega-final.md",final,"Entrega final empacotada, pronta para baixar","empacotador");
    concluirEtapaTempo("empacotador");
    finalizarTempoEsteira("concluída");
    finalizarCard(el, "Entrega empacotada", '<span class="badge verde">Empacotador Final</span>', "aprovado",
      "<p>Pacote final pronto abaixo: arquivo de cada etapa, entrega final e relatório, para baixar um por um ou tudo junto no ZIP.</p>"+artefatoCardHTML(artefatoFinal));
    setCargo("empacotador", "ok");
    metrica("aprovado");mostrarEntrega(final,{template:templateNome,nota:100,pedido,criteriosExtras,...metaBase});apagarCheckpoint();
  } catch(e){
    if(meuExecId!==execIdAtual)return;
    resetCargos();
    if(cardAtual){finalizarCard(cardAtual,e.name==="AbortError"?"Execução interrompida":"Execução falhou",'<span class="badge '+(e.name==="AbortError"?"amarelo":"vermelho")+'">Parado</span>',e.name==="AbortError"?"alerta":"reprovado","<p>Spinner encerrado.</p>");}
    if (e.name === "AbortError"){
      /* card e botoes ja tratados no clique de cancelar */
    } else {
      finalizarTempoEsteira("com erro");
      $("erro").textContent = e.message;
      card("Erro na esteira", '<span class="badge vermelho">Erro</span>', "reprovado", "<p>" + esc(e.message) + "</p><p>O checkpoint ficou salvo neste navegador.</p>"+acoesRecuperacaoHTML());
    }
  } finally {
    if(meuExecId===execIdAtual){
      $("iniciar").disabled = false; $("demo").disabled = false;
      $("cancelar").disabled = true;
      controller = null;
      liberarWakeLock();
    }
  }
};

let timerCopiado;
const HIST_KEY="esteiraai_historico";
let historicoMemoria=[];function lerHistorico(){try{const v=JSON.parse(localStorage.getItem(HIST_KEY)||"[]");return Array.isArray(v)?v.slice(0,5):[];}catch(e){return historicoMemoria.slice(0,5);}}
function salvarHistorico(texto,meta){
  try{
    const itens=[{id:Date.now(),quando:new Date().toISOString(),templateNome:meta?.template||"Esteira",pedidoTrecho:(meta?.pedido||"").slice(0,80),notaFinal:meta?.nota??null,textoFinal:texto,artefatos:artefatosParaSalvar()},...lerHistorico()].slice(0,5);historicoMemoria=itens;
    localStorage.setItem(HIST_KEY,JSON.stringify(itens));
  }catch(e){}
  renderHistorico();
}
function renderHistorico(){
  const box=$("historico");if(!box)return;
  const itens=lerHistorico();
  box.innerHTML=itens.length?"":'<p class="muted">Nenhuma entrega salva ainda neste navegador.</p>';
  itens.forEach((it,i)=>{
    const d=document.createElement("div");d.className="histItem";
    const data=new Date(it.quando).toLocaleString("pt-BR");
    d.innerHTML="<div><b>"+esc(it.templateNome||it.template||"Esteira")+"</b>"+((it.notaFinal??it.nota)!=null?' · Nota '+esc(String(it.notaFinal??it.nota))+"/100":"")+"<small>"+esc(data)+'</small><span class="histPedido">'+esc(it.pedidoTrecho||"Pedido não registrado")+"</span></div>";
    const acoes=document.createElement("div");acoes.className="histAcoes";
    const b=document.createElement("button");b.type="button";b.className="btn ghost";b.textContent="Abrir";
    b.onclick=()=>mostrarEntrega(it.textoFinal||it.texto,{template:it.templateNome||it.template,nota:it.notaFinal??it.nota,pedido:it.pedidoTrecho},false,it.artefatos);
    const del=document.createElement("button");del.type="button";del.className="btn ghost";del.textContent="Excluir";
    del.onclick=()=>{const novos=lerHistorico().filter((_,idx)=>idx!==i);historicoMemoria=novos;try{localStorage.setItem(HIST_KEY,JSON.stringify(novos));}catch(e){}renderHistorico();};
    acoes.append(b,del);d.appendChild(acoes);box.appendChild(d);
  });
}
function artefatosParaSalvar(){
  const total=artefatosEtapas.reduce((soma,a)=>soma+a.conteudo.length,0);
  if(total>600000)return [];
  return artefatosEtapas.map(a=>({nome:a.nome,conteudo:a.conteudo,descricao:a.descricao,cargo:a.cargo}));
}
function gerarRelatorioTexto(){
  const m=metaAtual||{};
  const tempos=CARGOS_TEMPO.map(cargo=>{
    const duracoes=tempoExec?.duracoes[cargo]||[];
    return "- "+ROTULOS_CARGO[cargo]+": "+(duracoes.length?formatarDuracao(duracoes.reduce((soma,n)=>soma+n,0))+" medido":"não executado ou reaproveitado");
  });
  return ["# Relatório EsteirAI","","- Data: "+new Date().toLocaleString("pt-BR"),"- Template: "+(m.template||"Não informado"),"- Nota final: "+(m.nota??"Não informada")+"/100","- Pedido: "+(m.pedido||"Não informado"),"- Critérios extras: "+((m.criteriosExtras||[]).join(" | ")||"Nenhum"),"- Modo: "+(m.modo||"Não informado"),"- Tentativas máximas: "+(m.tentativas||3),"- Quantidade de critérios: "+(m.qtdRegras||"automático"),"- Material de referência: "+(m.temReferencia?"Sim":"Não"),"","## Tempo medido por etapa","",...tempos,"","## Arquivos gerados","",...arquivosFinaisAtuais(false).map(a=>"- `"+a.nome+"`: "+(a.descricao||"Arquivo da esteira")),"","## Entrega final","",entregaFinal,"","Gerado localmente pelo EsteirAI. Nenhum dado foi enviado para servidor de analytics."].join("\n");
}
function arquivosFinaisAtuais(incluirRelatorio=true){
  const arquivos=[...artefatosEtapas];
  if(entregaFinal){
    if(!arquivos.some(a=>a.nome==="entrega-final.md"||a.nome==="entrega-parcial.md")){
      arquivos.push({nome:"entrega-final.md",conteudo:entregaFinal,descricao:"Entrega final pronta para baixar",cargo:"empacotador"});
    }
    extrairArquivosCodigoMarkdown(entregaFinal).forEach(a=>{
      if(a.nome!=="entrega-final.md")arquivos.push(a);
    });
    if(incluirRelatorio)arquivos.push({nome:"relatorio-esteirai.md",conteudo:gerarRelatorioTexto(),descricao:"Relatório da execução com tempos e lista de arquivos",cargo:"empacotador"});
  }
  return arquivosUnicos(arquivos);
}
function mostrarEntrega(texto,meta,salvar=true,artefatosSalvos=null){
  entregaFinal = texto; metaAtual=meta||metaAtual; $("copiado").textContent="";
  if(Array.isArray(artefatosSalvos)&&artefatosSalvos.length){
    artefatosEtapas=artefatosSalvos.map(a=>({id:"artefato-"+(++seqArtefato),nome:sanitizarNomeArquivo(a.nome,"arquivo.md"),conteudo:String(a.conteudo||""),descricao:a.descricao||"Arquivo da esteira",cargo:a.cargo||""}));
    renderArquivosEtapas();
  }
  if(!artefatosEtapas.some(a=>a.nome==="entrega-final.md"||a.nome==="entrega-parcial.md")){
    registrarArtefato("entrega-final.md",texto,"Entrega final pronta para baixar","empacotador");
  }
  if(salvar)salvarHistorico(texto,meta);
  $("entrega").textContent = texto;
  renderListaArquivos($("arquivosFinais"),arquivosFinaisAtuais());
  $("entregaCard").hidden = false;
  $("entregaCard").scrollIntoView({ behavior: "smooth" });
}
$("copiar").onclick = async () => {
  try { await navigator.clipboard.writeText(entregaFinal); $("copiado").textContent = "✓ Copiado!"; clearTimeout(timerCopiado); timerCopiado=setTimeout(()=>$("copiado").textContent="",3000); }
  catch(e){ $("copiado").textContent = "Selecione o texto e copie manualmente."; }
};
function baixarTexto(nome,texto){baixarBlob(nome,new Blob([texto],{type:"text/markdown;charset=utf-8"}));}
$("relatorio").onclick=()=>baixarTexto("relatorio-esteirai.md",gerarRelatorioTexto());
$("baixar").onclick=()=>baixarTexto("entrega-final.md",entregaFinal);
$("baixarZip").onclick=()=>baixarZipArquivos(arquivosFinaisAtuais(),"esteirai-pacote-final.zip");
$("baixarPacoteMd").onclick=()=>baixarPacoteMdArquivos(arquivosFinaisAtuais());

/* ---------- Fase 2: demo, histórico, PDF, Fundador ---------- */
$("imprimir").onclick=()=>window.print();
$("limparHistorico").onclick=()=>{historicoMemoria=[];try{localStorage.removeItem(HIST_KEY);}catch(e){}renderHistorico();};
renderHistorico();renderTemplates();renderMetricas();
$("template").addEventListener("change",renderTemplates);
$("limparMetricas").onclick=()=>{metricasMemoria={};try{localStorage.removeItem(METRICAS_KEY);}catch(e){}renderMetricas();};


/* ---------- Favoritos: esteirai_favoritos ---------- */
const FAV_KEY="esteirai_favoritos";
let favoritosMemoria=[];
function lerFavoritos(){try{const v=JSON.parse(localStorage.getItem(FAV_KEY)||"[]");return Array.isArray(v)?v.slice(0,20):[];}catch(e){return favoritosMemoria.slice(0,20);}}
function salvarFavoritos(itens){favoritosMemoria=itens.slice(0,20);try{localStorage.setItem(FAV_KEY,JSON.stringify(favoritosMemoria));}catch(e){}renderFavoritos();}
function renderFavoritos(){
  const box=$("favoritos");if(!box)return;
  const itens=lerFavoritos();
  box.innerHTML=itens.length?"":'<p class="muted">Nenhum favorito ainda. Favorite uma entrega para ela ficar aqui.</p>';
  itens.forEach((it,i)=>{
    const d=document.createElement("div");d.className="histItem";
    const data=new Date(it.quando).toLocaleString("pt-BR");
    d.innerHTML="<div><b>⭐ "+esc(it.templateNome||"Esteira")+"</b>"+(it.notaFinal!=null?' · Nota '+esc(String(it.notaFinal))+"/100":"")+"<small>"+esc(data)+'</small><span class="histPedido">'+esc(it.pedidoTrecho||"Pedido não registrado")+"</span></div>";
    const acoes=document.createElement("div");acoes.className="histAcoes";
    const b=document.createElement("button");b.type="button";b.className="btn ghost";b.textContent="Abrir";
    b.onclick=()=>mostrarEntrega(it.textoFinal,{template:it.templateNome,nota:it.notaFinal,pedido:it.pedidoTrecho},false,it.artefatos);
    const del=document.createElement("button");del.type="button";del.className="btn ghost";del.textContent="Remover";
    del.onclick=()=>salvarFavoritos(lerFavoritos().filter((_,idx)=>idx!==i));
    acoes.append(b,del);d.appendChild(acoes);box.appendChild(d);
  });
}
$("favoritar").onclick=()=>{
  if(!entregaFinal){$("copiado").textContent="Nenhuma entrega para favoritar ainda.";return;}
  const itens=lerFavoritos();
  if(itens.some(it=>it.textoFinal===entregaFinal)){$("copiado").textContent="⭐ Já está nos favoritos.";return;}
  const m=metaAtual||{};
  salvarFavoritos([{id:Date.now(),quando:new Date().toISOString(),templateNome:m.template||"Esteira",pedidoTrecho:(m.pedido||"").slice(0,80),notaFinal:m.nota??null,textoFinal:entregaFinal,artefatos:artefatosParaSalvar()},...itens]);
  metrica("favorito");$("copiado").textContent="⭐ Favoritado!";
};
$("limparFavoritos").onclick=()=>salvarFavoritos([]);
renderFavoritos();

const DEMO_CRITERIOS=[
 "Arquitetura e stack justificadas",
 "Modelo de dados com relacionamentos e integridade",
 "API, telas e fluxos principais",
 "Autenticação e permissões por perfil",
 "Regras de negócio e prevenção de conflito de agenda",
 "Segurança, LGPD e auditoria",
 "Testes, deploy e observabilidade",
 "MVP, fora de escopo e roadmap"
];
function demoChecklist(falhas){
 return DEMO_CRITERIOS.map((criterio,i)=>falhas[i]
  ? {criterio,passou:false,obs:falhas[i]}
  : {criterio,passou:true,obs:"Atendido na versão avaliada."});
}
const DEMO={
 plano:"QUANTIDADE_CRITERIOS: 8\nProjeto Demo: Criar Sistemas. SaaS de agendamento para rede de clínicas com várias unidades, profissionais, convênios e lembretes.\n\nCritérios de aprovação:\n"+DEMO_CRITERIOS.map((c,i)=>(i+1)+". "+c+".").join("\n"),
 etapas:[
  {nota:74,
   texto:"# Sistema de agendamento para clínicas\n\n## Arquitetura\nAplicação web responsiva com API REST e banco relacional, escolhidos para separar agenda, cadastro e notificações e escalar por unidade.\n\n## Dados\nTabelas: unidades, profissionais, pacientes, serviços e agendamentos, com chaves estrangeiras entre elas.\n\n## API e telas\nTelas de agenda do dia, cadastro de paciente e confirmação. Endpoints para listar horários, criar e cancelar agendamento.\n\n## Acesso\nLogin por e-mail e senha para a equipe da clínica.\n\n## Regras\nUm profissional não pode ter dois agendamentos no mesmo horário.\n\n## Segurança\nConexão HTTPS e senha com hash.\n\n## Entrega\nPublicar a primeira versão e acompanhar erros relatados pelos usuários.\n\n## MVP\nAgenda, cadastro e lembrete simples. Pagamento online fica para depois.",
   checklist:demoChecklist({1:"Sem unicidade nem regra para profissional atender em mais de uma unidade.",3:"Sem perfis nem permissões: recepção, profissional e administrador misturados.",4:"Não trata duração variável, bloqueio, encaixe nem concorrência de duas reservas simultâneas.",5:"Sem consentimento, retenção, trilha de auditoria nem acesso mínimo a dados de saúde.",6:"Sem testes automatizados, ambiente de homologação, backup, métricas nem alertas."}),
   feedback:"Corrija os 5 itens falhos sem regredir arquitetura, API/telas e MVP: integridade e vínculos profissional-unidade no modelo de dados; perfis e permissões; regras de duração, bloqueio, encaixe e concorrência; LGPD com consentimento, retenção, acesso mínimo e auditoria; testes, homologação, backup, métricas e alertas."},
  {nota:96,
   texto:"# Sistema de agendamento para rede de clínicas\n\n## Arquitetura e stack\nWeb responsiva, API REST versionada e banco relacional transacional. Fila para lembretes, para a agenda não travar quando o envio falhar.\n\n## Modelo de dados\nUnidades, profissionais, vínculo profissional_unidade com horários próprios, pacientes, serviços com duração, convênios, agendamentos, bloqueios e lista de espera. Chaves estrangeiras, unicidade de documento do paciente por rede e restrição que impede sobreposição ativa do mesmo profissional.\n\n## API, telas e fluxos\nAgenda por unidade e profissional, busca de horários, reserva, confirmação, remarcação, cancelamento e encaixe. Endpoints versionados para disponibilidade, agendamentos, bloqueios e notificações, com respostas de erro padronizadas.\n\n## Autenticação e permissões\nAdministrador da rede, gestor de unidade, recepção, profissional e paciente. Cada perfil só acessa as unidades e ações do seu papel; paciente só vê os próprios agendamentos.\n\n## Regras de negócio\nDuração por serviço, intervalo entre atendimentos, bloqueios de férias e manutenção, encaixe somente com autorização da recepção e trava transacional contra duas reservas simultâneas no mesmo horário.\n\n## Segurança, LGPD e auditoria\nHTTPS, hash forte de senha, acesso mínimo, consentimento para lembretes, retenção definida, exportação e exclusão a pedido, registro de quem criou, alterou ou cancelou cada agendamento.\n\n## Testes e deploy\nTestes de regra de conflito, permissão e fluxo de reserva; homologação antes da produção e publicação com retorno rápido se a versão nova falhar.\n\n## MVP e roadmap\nMVP: agenda multiunidade, perfis, lembretes e relatórios básicos. Fora do MVP: pagamento online e prontuário. Roadmap: pagamento, aplicativo do paciente e previsão de faltas.",
   checklist:demoChecklist({6:"Faltam backup testado, métricas, logs estruturados e alertas de falha de lembrete e de erro da API."}),
   feedback:"Quase lá. Corrija só testes, deploy e observabilidade: backup automático com restauração testada, métricas de disponibilidade e de lembretes, logs sem dado sensível e alertas para erro da API e fila parada. Preserve os outros 7 critérios aprovados."},
  {nota:100,
   texto:"# Sistema de agendamento para rede de clínicas\n\n## Arquitetura e stack\nWeb responsiva, API REST versionada e banco relacional transacional. Fila para lembretes, para a agenda não travar quando o envio falhar.\n\n## Modelo de dados\nUnidades, profissionais, vínculo profissional_unidade com horários próprios, pacientes, serviços com duração, convênios, agendamentos, bloqueios e lista de espera. Chaves estrangeiras, unicidade de documento do paciente por rede e restrição que impede sobreposição ativa do mesmo profissional.\n\n## API, telas e fluxos\nAgenda por unidade e profissional, busca de horários, reserva, confirmação, remarcação, cancelamento e encaixe. Endpoints versionados para disponibilidade, agendamentos, bloqueios e notificações, com respostas de erro padronizadas.\n\n## Autenticação e permissões\nAdministrador da rede, gestor de unidade, recepção, profissional e paciente. Cada perfil só acessa as unidades e ações do seu papel; paciente só vê os próprios agendamentos.\n\n## Regras de negócio\nDuração por serviço, intervalo entre atendimentos, bloqueios de férias e manutenção, encaixe somente com autorização da recepção e trava transacional contra duas reservas simultâneas no mesmo horário.\n\n## Segurança, LGPD e auditoria\nHTTPS, hash forte de senha, acesso mínimo, consentimento para lembretes, retenção definida, exportação e exclusão a pedido, registro de quem criou, alterou ou cancelou cada agendamento.\n\n## Testes, deploy e observabilidade\nTestes automatizados de conflito, permissão e reserva; homologação antes da produção; publicação com retorno rápido. Backup automático diário com restauração testada, métricas de disponibilidade da API e de entrega de lembretes, logs estruturados sem dado sensível e alertas para erro da API, fila parada e falha repetida de lembrete.\n\n## MVP e roadmap\nMVP: agenda multiunidade, perfis, lembretes e relatórios básicos. Fora do MVP: pagamento online e prontuário. Roadmap: pagamento, aplicativo do paciente e previsão de faltas.",
   checklist:demoChecklist({}),feedback:""}
 ]
};
function checklistDemoHTML(itens,feedback){
 return '<ul class="checklist">'+itens.map(i=>"<li><span class=\""+(i.passou?"passou\">✓":"falhou\">✗")+"</span> "+esc(i.criterio)+"<small>"+esc(i.obs)+"</small></li>").join("")+"</ul>"+
 (feedback?"<p><b>Correção exigida:</b> "+esc(feedback)+"</p>":"");
}
const espera=(ms,signal)=>new Promise((resolve,reject)=>{const id=setTimeout(resolve,ms);signal?.addEventListener("abort",()=>{clearTimeout(id);reject(new DOMException("Cancelado","AbortError"));},{once:true});});
$("demo").onclick=async()=>{
 if(demoRodando)return;demoRodando=true;metrica("demo");
 $("erro").textContent="";$("feed").innerHTML="";$("entregaCard").hidden=true;
 controller=new AbortController();$("cancelar").disabled=false;$("iniciar").disabled=true;$("demo").disabled=true;resetCargos();setCiclo(0);limparArtefatosEtapas();entregaFinal="";metaAtual=null;iniciarTempoEsteira({demo:true,maxTentativas:3});
 card("MODO DEMO",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Simulação sem chave, template Criar Sistemas: SaaS de agendamento para rede de clínicas, 8 critérios, notas 74, 96 e 100 em 3 ciclos de exemplo. Na esteira real, as tentativas são as que você configurar, de 1 a 5.</p>");
 try{
  setCargo("arquiteto","ativo");marcarEtapaTempo("arquiteto",1);
  let el=cardExecutando("Arquiteto / PM","Demo: montando plano e critérios do sistema");
  await espera(900,controller.signal);
  const artefatoPlanoDemo=registrarArtefato("plano.md",DEMO.plano,"Plano e 8 critérios do Arquiteto na demo, consumido pelo Criador e pelo Fiscal","arquiteto");
  concluirEtapaTempo("arquiteto");
  finalizarCard(el,"Demo: plano + 8 critérios de aprovação",'<span class="badge">Arquiteto / PM</span>',"",corpoExpansivel(DEMO.plano)+artefatoCardHTML(artefatoPlanoDemo));
  setCargo("arquiteto","ok");
  for(let i=0;i<DEMO.etapas.length;i++){
   const etapa=DEMO.etapas[i],versao=i+1;
   setCiclo(versao);setCargo("criador","ativo");setCargo("fiscal","");marcarEtapaTempo("criador",versao);
   el=cardExecutando("Criador / Executor",versao===1?"Demo: gerando o sistema v1":"Demo: corrigindo o sistema para a v"+versao);
   await espera(900,controller.signal);
   const artefatoRascunhoDemo=registrarArtefato("rascunho-v"+versao+".md",etapa.texto,"Rascunho v"+versao+" do Criador na demo, consumido pelo Fiscal","criador");
   concluirEtapaTempo("criador");
   finalizarCard(el,"Entregável v"+versao,'<span class="badge">Criador / Executor</span>',"",corpoExpansivel(etapa.texto)+artefatoCardHTML(artefatoRascunhoDemo));
   setCargo("criador","ok");setCargo("fiscal","ativo");marcarEtapaTempo("fiscal",versao);
   el=cardExecutando("Fiscal / Auditor QA","Demo: auditando a v"+versao+" contra os 8 critérios");
   await espera(900,controller.signal);
   const relatorioFiscalDemo="# Relatório do Fiscal v"+versao+"\n\n- Nota: "+etapa.nota+"/100\n- Aprovado: "+(etapa.nota===100?"sim":"não")+"\n- Critérios auditados: 8\n\n## Checklist\n\n"+etapa.checklist.map((item,idx)=>(idx+1)+". ["+(item.passou?"x":" ")+"] "+item.criterio+": "+item.obs).join("\n")+"\n\n## Correção exigida\n\n"+(etapa.feedback||"Nenhuma. Entrega aprovada.")+"\n";
   const artefatoFiscalDemo=registrarArtefato("relatorio-fiscal-v"+versao+".md",relatorioFiscalDemo,"Relatório e nota "+etapa.nota+"/100 do Fiscal na demo","fiscal");
   registrarArtefato("nota-fiscal-v"+versao+".json",JSON.stringify({nota:etapa.nota,aprovado:etapa.nota===100,checklist:etapa.checklist,feedback_correcao:etapa.feedback},null,2)+"\n","Nota e checklist do Fiscal em JSON na demo","fiscal");
   concluirEtapaTempo("fiscal");
   if(etapa.nota===100){
    finalizarCard(el,"APROVADO 100%",'<span class="badge verde">Fiscal / Auditor QA</span> <span class="nota">100/100</span>',"aprovado",checklistDemoHTML(etapa.checklist,"")+artefatoCardHTML(artefatoFiscalDemo));
    setCargo("fiscal","ok");
   }else{
    finalizarCard(el,"REPROVADO (Nota "+etapa.nota+"/100) - Devolvido ao Criador",'<span class="badge vermelho">Fiscal / Auditor QA</span> <span class="nota">'+etapa.nota+"/100</span>",'reprovado',checklistDemoHTML(etapa.checklist,etapa.feedback)+artefatoCardHTML(artefatoFiscalDemo));
    setCargo("fiscal","falhou");
   }
  }
  setCargo("empacotador","ativo");marcarEtapaTempo("empacotador",3);
  el=cardExecutando("Empacotador Final","Demo: formatando entrega em Markdown");
  await espera(800,controller.signal);
  const artefatoFinalDemo=registrarArtefato("entrega-final.md",DEMO.etapas[2].texto,"Entrega final empacotada na demo, pronta para baixar","empacotador");
  concluirEtapaTempo("empacotador");finalizarTempoEsteira("concluída");
  finalizarCard(el,"Entrega empacotada",'<span class="badge verde">Empacotador Final</span>',"aprovado","<p>Demo concluída sem chave e sem gastar cota. Pacote final pronto abaixo, com arquivo de cada etapa para baixar um por um ou tudo junto no ZIP.</p>"+artefatoCardHTML(artefatoFinalDemo));
  setCargo("empacotador","ok");
  metrica("aprovado");mostrarEntrega(DEMO.etapas[2].texto,{template:"Demo Criar Sistemas",nota:100,pedido:"SaaS de agendamento para rede de clínicas",modo:"Demo sem chave",tentativas:3,qtdRegras:8},false);
 }catch(e){resetCargos();if(cardAtual)finalizarCard(cardAtual,"Demo interrompida",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Spinner encerrado.</p>");card("Demo cancelada",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Simulação interrompida.</p>");}finally{demoRodando=false;controller=null;$("cancelar").disabled=true;$("iniciar").disabled=false;$("demo").disabled=false;}
};
