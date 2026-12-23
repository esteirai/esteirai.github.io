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


/* ---------- BYOK ---------- */
let chaveMemoria="";
const storage={
 get(){try{return localStorage.getItem("esteiraai_gemini_key")||"";}catch(e){return chaveMemoria;}},
 set(v){chaveMemoria=v;try{localStorage.setItem("esteiraai_gemini_key",v);return true;}catch(e){return false;}},
 remove(){chaveMemoria="";try{localStorage.removeItem("esteiraai_gemini_key");}catch(e){}}
};
function chaveSalva(){return storage.get();}
function atualizarChaveStatus(){
  $("chaveStatus").textContent = chaveSalva() ? "✓ Chave salva neste navegador." : "Nenhuma chave salva ainda.";
  if (chaveSalva()) $("apiKey").placeholder = "Chave salva (cole outra para trocar)";
}
$("salvarChave").onclick = () => {
  const v = $("apiKey").value.trim();
  if (!v) { $("chaveStatus").textContent = "Cole a chave antes de salvar."; return; }
  const persistiu=storage.set(v); if(!persistiu)$("chaveStatus").textContent="Chave guardada só nesta sessão, navegador bloqueou armazenamento.";
  $("apiKey").value = "";
  if(persistiu)atualizarChaveStatus();
};
let timerChave;
$("apiKey").addEventListener("paste",()=>setTimeout(()=>{if($("apiKey").value.trim())$("salvarChave").click();},0));
$("apiKey").addEventListener("input",()=>{clearTimeout(timerChave);timerChave=setTimeout(()=>{if($("apiKey").value.trim().length>=20)$("salvarChave").click();},900);});
$("limparChave").onclick = () => {
  storage.remove();
  $("apiKey").value = "";
  $("apiKey").placeholder = "Cole sua chave do Google AI Studio";
  atualizarChaveStatus();
};
atualizarChaveStatus();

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

/* ---------- Chamada Gemini ---------- */
async function chamarGemini(prompt, signal, jsonMode=false, modeloOverride=""){
  const key = chaveSalva();
  if (!key) throw new Error("Salve sua chave Gemini antes de iniciar a esteira, ou use o Modo Ponte sem chave.");
  const modelo = modeloOverride || $("modelo").value;
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelo) + ":generateContent";
  let resp;
  try {
    resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({contents:[{parts:[{text:prompt}]}],...(jsonMode?{generationConfig:{responseMimeType:"application/json",temperature:0.1}}:{})}),
      signal
    });
  } catch(e){
    if (e.name === "AbortError") throw e;
    throw new Error("Erro de rede ao falar com a Gemini. Confira sua internet e tente de novo.");
  }
  if (!resp.ok){
    let detalhe = "";
    try { detalhe = (await resp.json())?.error?.message || ""; } catch(e){}
    if (resp.status === 400 || resp.status === 403)
      throw new Error("Chave inválida ou sem permissão (" + resp.status + "). Confira a chave no AI Studio. " + detalhe);
    if (resp.status === 429)
      throw new Error("Limite de cota atingido (429). A faixa gratuita reseta depois; aguarde ou troque de modelo. " + detalhe);
    throw new Error("Erro da API Gemini (" + resp.status + "). " + detalhe);
  }
  const data = await resp.json();
  const texto = data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
  if (!texto) throw new Error("A Gemini retornou resposta vazia (possível bloqueio de segurança). Reformule o pedido.");
  return texto;
}


/* ---------- v2: Modo Ponte, IA por cargo, referência ---------- */
const OPCOES_CARGO=[
 ["api:padrao","API Gemini: modelo geral"],
 ["api:gemini-2.5-flash","API Gemini: gemini-2.5-flash"],
 ["api:gemini-2.5-flash-lite","API Gemini: gemini-2.5-flash-lite (rápido)"],
 ["api:gemini-2.5-pro","API Gemini: gemini-2.5-pro (forte)"],
 ["api:gemini-2.0-flash","API Gemini: gemini-2.0-flash"],
 ["ponte:ChatGPT","Modo Ponte: ChatGPT"],
 ["ponte:Claude","Modo Ponte: Claude"],
 ["ponte:Gemini (web)","Modo Ponte: Gemini (web)"],
 ["ponte:Outra IA","Modo Ponte: outra IA"]
];
document.querySelectorAll(".modeloCargo").forEach(sel=>{
  sel.innerHTML=OPCOES_CARGO.map(([v,r])=>'<option value="'+v+'">'+r+"</option>").join("");
});
function escolhaCargo(cargo){
  const sel=document.querySelector('.modeloCargo[data-cargo="'+cargo+'"]');
  const valor=sel?sel.value:"api:padrao";
  const [tipo,...resto]=valor.split(":");
  return {tipo,detalhe:resto.join(":")};
}
function cargoEhPonte(cargo){
  return $("modoExecucao").value==="ponte" || escolhaCargo(cargo).tipo==="ponte";
}
function precisaChave(){
  return ["arquiteto","criador","fiscal","empacotador"].some(c=>!cargoEhPonte(c));
}
let ponteResolver=null,ponteRejecter=null;
function fecharPonte(){ $("ponteCard").hidden=true; ponteResolver=null; ponteRejecter=null; }
function pedirPonte(cargoRotulo,iaNome,prompt,signal){
  return new Promise((resolve,reject)=>{
    ponteResolver=resolve; ponteRejecter=reject;
    $("ponteTitulo").textContent=cargoRotulo+" via "+iaNome;
    $("ponteInstrucao").textContent="Copie o prompt abaixo, cole no "+iaNome+", copie a resposta inteira e cole de volta. A esteira só continua com a sua resposta, e o Fiscal continua exigindo 100/100.";
    $("pontePrompt").value=prompt;
    $("ponteResposta").value="";
    $("ponteErro").textContent=""; $("ponteCopiado").textContent="";
    $("ponteCard").hidden=false;
    $("ponteCard").scrollIntoView({behavior:"smooth"});
    if(signal){
      if(signal.aborted){fecharPonte();reject(new DOMException("Cancelado","AbortError"));return;}
      signal.addEventListener("abort",()=>{fecharPonte();reject(new DOMException("Cancelado","AbortError"));},{once:true});
    }
  });
}
$("ponteCopiar").onclick=async()=>{
  try{await navigator.clipboard.writeText($("pontePrompt").value);$("ponteCopiado").textContent="✓ Prompt copiado!";}
  catch(e){$("pontePrompt").select();$("ponteCopiado").textContent="Prompt selecionado, copie com Ctrl+C.";}
};
$("ponteContinuar").onclick=()=>{
  const resp=$("ponteResposta").value.trim();
  if(!resp){$("ponteErro").textContent="Cole a resposta da IA externa antes de continuar.";return;}
  const resolve=ponteResolver; fecharPonte(); metrica("ponte");
  if(resolve)resolve(resp);
};
const ROTULOS_CARGO={arquiteto:"Arquiteto / PM",criador:"Criador / Executor",fiscal:"Fiscal / Auditor QA",empacotador:"Empacotador Final"};
async function chamarCargo(cargo,prompt,signal,jsonMode=false){
  if(cargoEhPonte(cargo)){
    const escolha=escolhaCargo(cargo);
    const ia=escolha.tipo==="ponte"?escolha.detalhe:"sua IA";
    return pedirPonte(ROTULOS_CARGO[cargo],ia,prompt,signal);
  }
  const escolha=escolhaCargo(cargo);
  const modelo=escolha.detalhe==="padrao"?"":escolha.detalhe;
  return chamarGemini(prompt,signal,jsonMode,modelo);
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
$("cancelar").onclick = () => { if (controller) controller.abort(); };

$("iniciar").onclick = async () => {
  const pedido = $("pedido").value.trim();
  $("erro").textContent = "";
  const chaveDigitada = $("apiKey").value.trim();
  if (chaveDigitada){
    clearTimeout(timerChave);
    const persistiu = storage.set(chaveDigitada);
    $("apiKey").value = "";
    if (persistiu) atualizarChaveStatus();
    else $("chaveStatus").textContent = "Chave guardada só nesta sessão, navegador bloqueou armazenamento.";
  }
  if (precisaChave() && !chaveSalva()){ $("erro").textContent = "Cole sua chave Gemini no campo no topo, ou troque para o Modo Ponte sem chave."; return; }
  if (!pedido){ $("erro").textContent = "Descreva o que você quer criar."; return; }

  const criteriosExtras=[...document.querySelectorAll(".criterioExtra")].map(i=>i.value.trim()).filter(Boolean).slice(0,3);
  const regrasLivres=$("regrasArquiteto").value.trim();
  const referencia=contextoReferencia();
  const maxTentativas=tentativasConfig();
  const qtdSelecionada=qtdRegrasConfig();
  const metaBase={modo:$("modoExecucao").value==="ponte"?"Modo Ponte":"API Gemini BYOK",tentativas:maxTentativas,qtdRegras:qtdSelecionada||"automático",temReferencia:Boolean(referencia)};
  const templateNome = $("template").selectedOptions[0].textContent;
  const templateGuia = TEMPLATES[$("template").value];
  metrica("inicio");
  controller = new AbortController();
  const signal = controller.signal;
  $("iniciar").disabled = true; $("demo").disabled = true;
  $("cancelar").disabled = false;
  $("entregaCard").hidden = true;
  $("feed").innerHTML = "";
  resetCargos(); setCiclo(0);

  try {
    /* Cargo 1: Arquiteto */
    setCargo("arquiteto", "ativo");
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
    let plano="",qtdRegras=null,erroArquiteto=null;
    for(let ra=1;ra<=2;ra++){
      try{
        plano=await chamarCargo("arquiteto",promptArquiteto+(ra>1?"\n\nA resposta anterior era inválida. Retorne o plano completo começando com QUANTIDADE_CRITERIOS: N, com N entre 3 e 15"+(qtdSelecionada?" e exatamente "+qtdSelecionada:"")+", seguido de exatamente N critérios numerados.":""),signal);
        qtdRegras=extrairQtdRegras(plano,qtdSelecionada);break;
      }catch(e){if(e.name==="AbortError")throw e;erroArquiteto=e;}
    }
    if(!qtdRegras)throw new Error("Arquiteto não definiu uma quantidade válida de critérios duas vezes. "+(erroArquiteto?.message||""));
    metaBase.qtdRegras=qtdRegras;
    finalizarCard(el, "Plano + "+qtdRegras+" critérios de aprovação", '<span class="badge">Arquiteto / PM</span>', "", corpoExpansivel(plano));
    setCargo("arquiteto", "ok");

    let entregavel = "", feedback = "", aprovado = false, nota = 0;

    for (let tentativa = 1; tentativa <= maxTentativas; tentativa++){
      setCiclo(tentativa);

      /* Cargo 2: Criador */
      setCargo("criador", "ativo"); setCargo("fiscal", "");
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
      entregavel = await chamarCargo("criador", promptCriador, signal);
      finalizarCard(el, "Entregável v" + tentativa, '<span class="badge">Criador / Executor</span>', "", corpoExpansivel(entregavel));
      setCargo("criador", "ok");

      /* Cargo 3: Fiscal */
      setCargo("fiscal", "ativo");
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
      const checklistHTML = '<ul class="checklist">' + fiscal.checklist.map(i =>
        "<li><span class=\"" + (i.passou ? "passou\">✓" : "falhou\">✗") + "</span> " + esc(i.criterio) +
        "<small>" + esc(i.obs) + "</small></li>").join("") + "</ul>" +
        (feedback && !aprovado ? "<p><b>Correção exigida:</b> " + esc(feedback) + "</p>" : "");

      if (aprovado){
        finalizarCard(el, "APROVADO 100%", '<span class="badge verde">Fiscal / Auditor QA</span> <span class="nota">' + nota + "/100</span>", "aprovado", checklistHTML);
        setCargo("fiscal", "ok");
        break;
      }
      finalizarCard(el, tentativa===maxTentativas?"REPROVADO (Nota "+nota+"/100) - Limite atingido":"REPROVADO (Nota " + nota + "/100) - Devolvido ao Criador",
        '<span class="badge vermelho">Fiscal / Auditor QA</span> <span class="nota">' + nota + "/100</span>", "reprovado", checklistHTML);
      setCargo("fiscal", "falhou");
      if (tentativa === maxTentativas){
        card("Limite de tentativas atingido: Intervenção Humana Necessária",
          '<span class="badge amarelo">Alerta</span>', "alerta",
          "<p>Foram " + maxTentativas + " tentativas sem bater 100 (última nota " + nota + "/100). " +
          "A última versão foi liberada abaixo para você revisar e ajustar na mão ou rodar de novo com pedido mais detalhado.</p>");
        mostrarEntrega(entregavel,{template:templateNome,nota,pedido,criteriosExtras,...metaBase});
        return;
      }
    }

    /* Cargo 4: Empacotador (só com 100) */
    setCargo("empacotador", "ativo");
    el = cardExecutando("Empacotador Final", "Formatando entrega em Markdown");
    const final = await chamarCargo("empacotador",
      "Você é o Empacotador Final. Formate o entregável aprovado abaixo como Markdown profissional e limpo, " +
      "com título, subtítulos, listas e tabelas quando ajudar. Não altere o conteúdo, não adicione comentários de bastidores, " +
      "não mencione critérios nem fiscalização. Entregue só o Markdown final.\n\n" + entregavel, signal);
    finalizarCard(el, "Entrega empacotada", '<span class="badge verde">Empacotador Final</span>', "aprovado",
      "<p>Entrega final pronta na área abaixo. Copie ou baixe o .md.</p>");
    setCargo("empacotador", "ok");
    metrica("aprovado");mostrarEntrega(final,{template:templateNome,nota:100,pedido,criteriosExtras,...metaBase});
  } catch(e){
    fecharPonte();
    resetCargos();
    if(cardAtual){finalizarCard(cardAtual,e.name==="AbortError"?"Execução interrompida":"Execução falhou",'<span class="badge '+(e.name==="AbortError"?"amarelo":"vermelho")+'">Parado</span>',e.name==="AbortError"?"alerta":"reprovado","<p>Spinner encerrado.</p>");}
    if (e.name === "AbortError"){
      card("Esteira cancelada pelo usuário", '<span class="badge amarelo">Cancelado</span>', "alerta",
        "<p>Execução interrompida. Nada foi entregue.</p>");
    } else {
      $("erro").textContent = e.message;
      card("Erro na esteira", '<span class="badge vermelho">Erro</span>', "reprovado", "<p>" + esc(e.message) + "</p>");
    }
  } finally {
    $("iniciar").disabled = false; $("demo").disabled = false;
    $("cancelar").disabled = true;
    controller = null;
  }
};

let timerCopiado;
const HIST_KEY="esteiraai_historico";
let historicoMemoria=[];function lerHistorico(){try{const v=JSON.parse(localStorage.getItem(HIST_KEY)||"[]");return Array.isArray(v)?v.slice(0,5):[];}catch(e){return historicoMemoria.slice(0,5);}}
function salvarHistorico(texto,meta){
  try{
    const itens=[{id:Date.now(),quando:new Date().toISOString(),templateNome:meta?.template||"Esteira",pedidoTrecho:(meta?.pedido||"").slice(0,80),notaFinal:meta?.nota??null,textoFinal:texto},...lerHistorico()].slice(0,5);historicoMemoria=itens;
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
    b.onclick=()=>mostrarEntrega(it.textoFinal||it.texto,{template:it.templateNome||it.template,nota:it.notaFinal??it.nota,pedido:it.pedidoTrecho},false);
    const del=document.createElement("button");del.type="button";del.className="btn ghost";del.textContent="Excluir";
    del.onclick=()=>{const novos=lerHistorico().filter((_,idx)=>idx!==i);historicoMemoria=novos;try{localStorage.setItem(HIST_KEY,JSON.stringify(novos));}catch(e){}renderHistorico();};
    acoes.append(b,del);d.appendChild(acoes);box.appendChild(d);
  });
}
function mostrarEntrega(texto,meta,salvar=true){
  entregaFinal = texto; metaAtual=meta||metaAtual; $("copiado").textContent="";
  if(salvar)salvarHistorico(texto,meta);
  $("entrega").textContent = texto;
  $("entregaCard").hidden = false;
  $("entregaCard").scrollIntoView({ behavior: "smooth" });
}
$("copiar").onclick = async () => {
  try { await navigator.clipboard.writeText(entregaFinal); $("copiado").textContent = "✓ Copiado!"; clearTimeout(timerCopiado); timerCopiado=setTimeout(()=>$("copiado").textContent="",3000); }
  catch(e){ $("copiado").textContent = "Selecione o texto e copie manualmente."; }
};
function baixarTexto(nome,texto){const blob=new Blob([texto],{type:"text/markdown;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);metrica("exportacao");}
$("relatorio").onclick=()=>{
  const m=metaAtual||{};
  const rel=["# Relatório EsteirAI","","- Data: "+new Date().toLocaleString("pt-BR"),"- Template: "+(m.template||"Não informado"),"- Nota final: "+(m.nota??"Não informada")+"/100","- Pedido: "+(m.pedido||"Não informado"),"- Critérios extras: "+((m.criteriosExtras||[]).join(" | ")||"Nenhum"),"- Modo: "+(m.modo||"Não informado"),"- Tentativas máximas: "+(m.tentativas||3),"- Quantidade de critérios: "+(m.qtdRegras||"automático"),"- Material de referência: "+(m.temReferencia?"Sim":"Não"),"","## Entrega final","",entregaFinal,"","Gerado localmente pelo EsteirAI. Nenhum dado foi enviado para servidor de analytics."].join("\n");
  baixarTexto("esteirai-relatorio.md",rel);
};
$("baixar").onclick = () => {
  const blob = new Blob([entregaFinal], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "esteirai-entrega.md";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);metrica("exportacao");
};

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
    b.onclick=()=>mostrarEntrega(it.textoFinal,{template:it.templateNome,nota:it.notaFinal,pedido:it.pedidoTrecho},false);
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
  salvarFavoritos([{id:Date.now(),quando:new Date().toISOString(),templateNome:m.template||"Esteira",pedidoTrecho:(m.pedido||"").slice(0,80),notaFinal:m.nota??null,textoFinal:entregaFinal},...itens]);
  metrica("favorito");$("copiado").textContent="⭐ Favoritado!";
};
$("limparFavoritos").onclick=()=>salvarFavoritos([]);
renderFavoritos();

const DEMO={
 plano:"QUANTIDADE_CRITERIOS: 5\nProjeto Demo: Lançamento de Micro-SaaS de agendamento para clínicas. Plano: página de vendas do Micro-SaaS.\n\nCritérios de aprovação:\n1. Headline com benefício e cidade.\n2. Preço e plano mensal explícitos.\n3. Prova social com número.\n4. CTA único e direto.\n5. FAQ com implantação e cancelamento.",
 v1:"Headline: Sistema de agendamento para clínicas. Mais de 120 clínicas já usam. CTA: Começar agora. FAQ: implantação assistida e cancelamento sem multa.",
 checklist74:[
  {criterio:"Headline com benefício e cidade",passou:false,obs:"Sem cidade e benefício genérico."},
  {criterio:"Preço e plano mensal explícitos",passou:false,obs:"Nenhum preço informado."},
  {criterio:"Prova social com número",passou:true,obs:"Número presente."},
  {criterio:"CTA único e direto",passou:true,obs:"“Começar agora” é direto."},
  {criterio:"FAQ com implantação e cancelamento",passou:true,obs:"Implantação e cancelamento cobertos."}],
 feedback:"Corrija só o que falhou: headline citando Uberlândia e o benefício de reduzir faltas, e preço do plano mensal explícito. Preserve prova social, CTA único e FAQ, que já passaram.",
 v2:"Headline: Clínicas de Uberlândia reduzem faltas com agendamento automático. Plano mensal de R$ 119,90. Mais de 120 clínicas já usam. CTA: Começar agora. FAQ: implantação assistida e cancelamento sem multa.",
 checklist100:[
  {criterio:"Headline com benefício e cidade",passou:true,obs:"Reduzir faltas em Uberlândia."},
  {criterio:"Preço e plano mensal explícitos",passou:true,obs:"R$ 119,90 por mês."},
  {criterio:"Prova social com número",passou:true,obs:"Mais de 120 clínicas."},
  {criterio:"CTA único e direto",passou:true,obs:"Um único CTA."},
  {criterio:"FAQ com implantação e cancelamento",passou:true,obs:"Implantação e cancelamento cobertos."}],
 final:"# Clínicas de Uberlândia reduzem faltas com agendamento automático\n\nPlano mensal de **R$ 119,90**.\n\nMais de 120 clínicas já usam.\n\n**CTA:** Começar agora.\n\n## FAQ\n- Implantação assistida.\n- Cancelamento sem multa."
};
function checklistDemoHTML(itens,feedback){
 return '<ul class="checklist">'+itens.map(i=>"<li><span class=\""+(i.passou?"passou\">✓":"falhou\">✗")+"</span> "+esc(i.criterio)+"<small>"+esc(i.obs)+"</small></li>").join("")+"</ul>"+
 (feedback?"<p><b>Correção exigida:</b> "+esc(feedback)+"</p>":"");
}
const espera=(ms,signal)=>new Promise((resolve,reject)=>{const id=setTimeout(resolve,ms);signal?.addEventListener("abort",()=>{clearTimeout(id);reject(new DOMException("Cancelado","AbortError"));},{once:true});});
let demoRodando=false;
$("demo").onclick=async()=>{
 if(demoRodando)return;demoRodando=true;metrica("demo");
 $("erro").textContent="";$("feed").innerHTML="";$("entregaCard").hidden=true;
 controller=new AbortController();$("cancelar").disabled=false;$("iniciar").disabled=true;$("demo").disabled=true;resetCargos();setCiclo(0);card("MODO DEMO",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Simulação sem chave: Lançamento de Micro-SaaS.</p>");
 try{
  setCargo("arquiteto","ativo");
  let el=cardExecutando("Arquiteto / PM","Demo: montando plano e critérios");
  await espera(1100,controller.signal);
  finalizarCard(el,"Demo: plano + 5 critérios de aprovação (exemplo)",'<span class="badge">Arquiteto / PM</span>',"",corpoExpansivel(DEMO.plano));
  setCargo("arquiteto","ok");setCiclo(1);
  setCargo("criador","ativo");
  el=cardExecutando("Criador / Executor","Demo: gerando entregável v1");
  await espera(1100,controller.signal);
  finalizarCard(el,"Entregável v1",'<span class="badge">Criador / Executor</span>',"",corpoExpansivel(DEMO.v1));
  setCargo("criador","ok");setCargo("fiscal","ativo");
  el=cardExecutando("Fiscal / Auditor QA","Demo: auditando contra os 5 critérios do exemplo");
  await espera(1100,controller.signal);
  finalizarCard(el,"REPROVADO (Nota 74/100) - Devolvido ao Criador",'<span class="badge vermelho">Fiscal / Auditor QA</span> <span class="nota">74/100</span>',"reprovado",checklistDemoHTML(DEMO.checklist74,DEMO.feedback));
  setCargo("fiscal","falhou");setCiclo(2);
  setCargo("criador","ativo");
  el=cardExecutando("Criador / Executor","Demo: corrigindo com o feedback do Fiscal");
  await espera(1100,controller.signal);
  finalizarCard(el,"Entregável v2",'<span class="badge">Criador / Executor</span>',"",corpoExpansivel(DEMO.v2));
  setCargo("criador","ok");setCargo("fiscal","ativo");
  el=cardExecutando("Fiscal / Auditor QA","Demo: reauditando a v2");
  await espera(1100,controller.signal);
  finalizarCard(el,"APROVADO 100%",'<span class="badge verde">Fiscal / Auditor QA</span> <span class="nota">100/100</span>',"aprovado",checklistDemoHTML(DEMO.checklist100,""));
  setCargo("fiscal","ok");setCargo("empacotador","ativo");
  el=cardExecutando("Empacotador Final","Demo: formatando entrega em Markdown");
  await espera(1000,controller.signal);
  finalizarCard(el,"Entrega empacotada",'<span class="badge verde">Empacotador Final</span>',"aprovado","<p>Demo concluída sem chave e sem gastar cota. Para rodar com seu projeto, cole sua chave Gemini e aperte Iniciar Esteira.</p>");
  setCargo("empacotador","ok");
  metrica("aprovado");mostrarEntrega(DEMO.final,{template:"Demo sem chave",nota:100,pedido:"Lançamento de Micro-SaaS de agendamento para clínicas"},false);
 }catch(e){resetCargos();if(cardAtual)finalizarCard(cardAtual,"Demo interrompida",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Spinner encerrado.</p>");card("Demo cancelada",'<span class="badge amarelo">MODO DEMO</span>',"alerta","<p>Simulação interrompida.</p>");}finally{demoRodando=false;controller=null;$("cancelar").disabled=true;$("iniciar").disabled=false;$("demo").disabled=false;}
};
