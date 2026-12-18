window.creator = (() => {
  const $ = selector => document.querySelector(selector);
  const root = $('.container'), input = $('#dareText'), level = $('#deckDifficulty');
  const truth = DECK_KIND === 'truth';
  const t = (sv,en) => architectLanguage.language() === 'en' ? en : sv;
  const node = (parent, tag, text='', cls='') => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const button = (parent,label,action,selected) => {
    const b = node(parent,'button',label);
    b.type = 'button';
    b.onclick = action;
    if (selected !== undefined) b.setAttribute('aria-pressed',selected);
    return b;
  };
  const modes = node(root,'div','','creator-modes');
  const head = node(root,'div','','guide');
  const body = node(root,'div','','guide');
  $('.deck-settings').before(modes,head);
  $('.composer').after(body);
  let guided = true, step = 0, count, minimum, gender, originalTags;
  const tagState = () => JSON.stringify([...manualTags]);
  const previous = () => editingIndex === null ? {} : deckDares[editingIndex];
  const roles = text => DareRoleWords.partner.test(text) ? 3 : /\[(TARGETS?|HENS?|SUBJECT)\]/i.test(text) ? 2 : 1;
  const choices = () => [t('Alla','Anyone'),t('Kvinna','Woman'),t('Man','Man'),t('Kvinna eller bisexuell man','Woman or bisexual man')];
  const genders = ['', 'woman','man','woman_or_bi_man'];
  const roleNames=['active','target','partner'];
  const roleEdits=new Map();
  // undefined keeps imported metadata; null explicitly restores automatic checks.
  let pairEdit;
  const advancedPairs=node(root,'div');
  body.after(advancedPairs);
  function pairLabel(pair){
    return pair.map(role=>'ABC'[roleNames.indexOf(role)]||'?').join(' ↔ ');
  }
  function showPairs(parent,card){
    if(truth || (roles(card.text)!==3 && !card.sexualPairs?.length))return;
    const box=node(parent,'section','','pair-settings');
    parent.querySelector('.limits')?.before(box);
    const triple=roles(card.text)===3;
    const selected=DareRoleWords.pairsFor(card);
    const explicit=Array.isArray(card.sexualPairs) && card.sexualPairs.length>0;
    node(box,'strong',t('Vilka har intim kontakt med varandra?','Who has intimate contact with whom?'));
    if(triple){
      node(box,'p',t('Markera alla par som har kontakt. Om A har kontakt med både B och C väljer du A ↔ B och A ↔ C.','Select every pair involved. If A interacts with both B and C, choose A ↔ B and A ↔ C.'));
      const row=node(box,'div','','pair-options');
      const pairs=DareRoleWords.allPairs;
      const active=pairs.map(([a,b])=>selected.some(p=>Array.isArray(p)&&p.includes(a)&&p.includes(b)));
      pairs.forEach((pair,i)=>{
        const b=button(row,pairLabel(pair),()=>{
          const next=pairs.filter((_,k)=>k===i?!active[k]:active[k]);
          if(!next.length && DareRoleWords.pairsFor({...card,sexualPairs:undefined}).length){
            hint.textContent=t('Minst ett par behövs för de valda taggarna.','These tags require at least one pair.');
            return;
          }
          pairEdit=next.length?next:null;
          refreshPairs();
          parent.querySelectorAll('.pair-options button')[i]?.focus({preventScroll:true});
        },active[i]);
        b.dataset.pair=pair.join('-');
      });
    }
    const hint=node(box,'p','','pair-hint');
    hint.setAttribute('role','status');
    hint.textContent=explicit?t('Spelet kontrollerar bådas läggning i varje valt par. Alla deltagares veton gäller.','The game checks both preferences in each selected pair. Everyone’s vetoes still apply.'):
      selected.length?t('Automatiskt kontrolleras alla tre par för de här taggarna.','These tags automatically check all three pairs.'):
      t('Ingen parkontroll med nuvarande taggar. Välj par om uppdraget innebär intim kontakt.','No pair checks for these tags. Select pairs if the dare involves intimate contact.');
    if(explicit){
      if(!triple)node(box,'p',selected.filter(Array.isArray).map(pairLabel).join(', '));
      button(box,t('Återgå till automatiskt val','Restore automatic checks'),()=>{
        pairEdit=null;
        refreshPairs();
      });
    }
  }
  function refreshPairs(){
    if(truth || (guided && step!==3))return;
    const parent=guided?head:advancedPairs;
    parent.querySelector('.pair-settings')?.remove();
    showPairs(parent,composeCard(input.value));
  }
  function roleGender(i){
    if(roleEdits.has(i))return roleEdits.get(i);
    const card=previous();
    if(i===0 && card.answererGender)return card.answererGender;
    const req=Array.isArray(card.anatomyRequirements) && card.anatomyRequirements.find(r=>r?.role===roleNames[i]);
    return req?.gender==='kvinna'?'woman':req?.gender||'';
  }
  function editRole(i,value){
    roleEdits.set(i,value);
    if(value)sampleMen[i]=value==='man';
  }
  function apply(card) {
    // Synthetic checkbox overrides used while opening older cards are UI state only.
    if (originalTags !== undefined && originalTags === tagState() && card.text === previous().text) {
      card.tags = previous().tags;
      for (const key of ['tagOverrides','equipmentAlternatives']) {
        if (key in previous()) card[key] = previous()[key];
        else delete card[key];
      }
    }
    if (minimum !== undefined) {
      if (minimum === '') delete card.minPlayers;
      else card.minPlayers = Number(minimum);
    }
    if (gender !== undefined) {
      if (gender) card.answererGender = gender;
      else delete card.answererGender;
    }
    // Keep legacy rules and metadata intact unless this role was explicitly edited.
    for(const [i,value] of roleEdits){
      const role=roleNames[i];
      if(i===0){
        if(value)card.answererGender=value;
        else delete card.answererGender;
      }
      const requirements=card.anatomyRequirements||[];
      if(!Array.isArray(requirements))continue;
      if(!i && !requirements.some(r=>r?.role===role))continue;
      const updated=requirements.filter(r=>r?.role!==role);
      if(value){
        const matches=requirements.filter(r=>r?.role===role);
        const gender=value==='woman'?'kvinna':'man';
        if(matches.length)updated.push(...matches.map(r=>({...r,gender})));
        else updated.push({role,gender});
      }
      if(updated.length)card.anatomyRequirements=updated;
      else delete card.anatomyRequirements;
    }
    if(pairEdit===null)delete card.sexualPairs;
    else if(pairEdit!==undefined)card.sexualPairs=pairEdit;
    return card;
  }
  function issue(c) {
    const plain = c.text.replace(DareRoleWords.pattern,'');
    if (/[[\]]/.test(plain)) return t('Kontrollera hakparenteser och namnknappar.','Check brackets and name buttons.');
    if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(plain)) return t('Skriv vad spelaren ska göra eller svara på.','Write an instruction or question.');
    if (c.text.trim().length > 1500 || c.tags.length > 30 || Object.keys(c.tagOverrides || {}).length > 60)
      return t('Max 1 500 tecken, 30 taggar och 60 manuella val.','Limit of 1,500 characters, 30 tags and 60 overrides.');
    if (guided && count && count !== roles(c.text)) return t('Anpassa antalet deltagare eller infoga rätt namn i texten.','Adjust participants or insert matching names in the text.');
    if (c.minPlayers != null && (!Number.isSafeInteger(c.minPlayers) || c.minPlayers < 1))
      return t('Ange ett positivt heltal för gruppstorlek.','Enter a positive whole number for group size.');
    if (c.answererGender && !genders.includes(c.answererGender)) return t('Kontrollera vem som kan få kortet.','Check who can receive this card.');
    if(!truth && roles(c.text)<3 && roleEdits.get(2))
      return t('Infoga C eller ändra kravet för C i steg 2.','Insert C or change the requirement for C in step 2.');
    if(!truth && roles(c.text)===1 && roleEdits.get(1))
      return t('Infoga B eller ändra kravet för B i steg 2.','Insert B or change the requirement for B in step 2.');
    const invalid = t('Kontrollera importerade roll- och utrustningskrav.','Check imported role and equipment requirements.');
    const validRole = r => ['active','target'].includes(r) || (r === 'partner' && roles(c.text) === 3);
    const pair = (a,b) => validRole(a) && validRole(b) && a !== b;
    const items = a => Array.isArray(a) && a.every(i => typeof i === 'string' && i.trim());
    if (!items(c.optionalEquipment ?? []) || !Array.isArray(c.equipmentAlternatives ?? []) ||
        (c.equipmentAlternatives ?? []).length > 10 || !(c.equipmentAlternatives ?? []).every(g => items(g) && g.length)) return invalid;
    for (const [field,check] of [
      ['sexualPairs',p => Array.isArray(p) && p.length === 2 && pair(...p)],
      ['anatomyRequirements',r => validRole(r?.role) && ['man','kvinna'].includes(r.gender)],
      ['penetrationRules',r => pair(r?.actor,r?.receiver) && (!r.receiverGender || ['man','kvinna'].includes(r.receiverGender))]
    ]) if (c[field] != null && (!Array.isArray(c[field]) || !c[field].every(check))) return invalid;
    return '';
  }
  // Move the existing controls, including their event handlers, only in guided mode.
  const settings = $('.deck-settings'), panel = $('#card-preview');
  const admin = node(root,'details','','deck-drawer');
  const caption = node(admin,'summary');
  const controls = [...root.children].slice([...root.children].indexOf($('.action-btns')), -1);
  let savedMessage='';
  function updateDeck() {
    admin.classList.toggle('empty', !deckDares.length);
    caption.replaceChildren();
    node(caption,'strong',t('Min kortlek','My deck'));
    node(caption,'span',deckDares.length+' '+(deckDares.length===1?t('kort','card'):t('kort','cards')));
  }
  new MutationObserver(updateDeck).observe($('#cardCount'),{childList:true});
  function layout() {
    if (guided && settings.parentNode !== admin) admin.append(settings,...controls);
    if (!guided && settings.parentNode === admin) {
      head.after(settings);
      admin.before(...controls);
    }
    updateDeck();
  }
  // Local preview choices never become card restrictions.
  const sampleMen=[false,false,false];
  const sampleNames=[['Mia','Liam'],['Lisa','Eliot'],['Sara','Sune']];
  const englishCard=()=> (previous().language || architectLanguage.language())==='en';
  function examples(){
    return sampleNames.map((names,i)=>({name:names[Number(sampleMen[i])],gender:sampleMen[i]?'man':'kvinna'}));
  }
  function preview() {
    hidePreview();
    previewCard(examples());
    if (!input.value.trim()) {
      panel.textContent=t('Här ser du kortet medan du skriver.','Your card will appear here as you type.');
      panel.style.display='block';
    } else {
      panel.querySelector('strong').remove();
    }
  }
  function cardFace(n) {
    const samples=node(head,'div','','sample-players');
    node(samples,'h4',t('Vilka vill du se på kortet?','Who should appear in the preview?'));
    node(samples,'p',t('Valen gäller bara förhandsvisningen. De ändrar inte vem som kan få kortet.','These choices only affect the preview. They do not restrict who can draw the card.'));
    sampleNames.slice(0,n).forEach((names,i)=>{
      const row=node(samples,'div','','sample-row');
      row.setAttribute('role','group');
      row.setAttribute('aria-label',t('Spelare ','Player ')+'ABC'[i]);
      badge(row,i);
      names.forEach((name,j)=>{
        const b=button(row,'',()=>{
          head.querySelector('.name-menu')?.replaceChildren();
          sampleMen[i]=Boolean(j);
          [...row.querySelectorAll('button')].forEach((el,k)=>el.setAttribute('aria-pressed',j===k));
          preview();
        },sampleMen[i]===Boolean(j));
        node(b,'strong',name);
        node(b,'span',j?t('Kille','Man'):t('Tjej','Woman'));
      });
    });
    if(n>1 && englishCard()) node(samples,'p',t('Engelska kort använder alltid they, them och their.','English cards always use they, them and their.'));

    const face=node(head,'div','','card-face');
    node(face,'small',(truth?'TRUTH':'DARE')+'   ✦   '+level.selectedOptions[0].textContent);
    face.append(panel);
    preview();
    node(face,'small',t('Förhandsvisning med exempelnamn','Preview with sample names'));
  }
  function badge(parent,i) {
    node(parent,'span','ABC'[i],'avatar player-'+i);
  }
  function participants(n) {
    node(head,'p',truth?t('Vilka ska nämnas i frågan?','Who is the question about?'):t('Hur många har en roll i uppdraget?','How many people have a role in the dare?'));
    const row=node(head,'div','','choices people');
    [t('Solo','Solo'),t('Två personer','Two people'),t('Tre personer','Three people')].forEach((label,i)=>{
      const b=button(row,'',()=>{
        if(!truth && i+1<n){
          const removed=roleNames.map((_,j)=>j).filter(j=>j>i && j<n && roleGender(j));
          const pairs=composeCard(input.value).sexualPairs;
          const resetPairs=Array.isArray(pairs)&&pairs.some(pair=>Array.isArray(pair)&&pair.some(role=>roleNames.indexOf(role)>i));
          if((removed.length || resetPairs) && !confirm(t('Ta bort krav för spelarna som utgår och återgå till automatiskt parval om de ingår i ett par?','Remove requirements for omitted players and restore automatic pairing if they were paired?')))return;
          if(resetPairs)pairEdit=null;
          removed.forEach(j=>editRole(j,''));
        }
        count=i+1;
        render();
      },n===i+1);
      const icons=node(b,'span','','people-icons');
      icons.setAttribute('aria-hidden','true');
      for(let j=0;j<=i;j++) node(icons,'i');
      node(b,'strong',label);
    });
    node(head,'h4',t('Så fördelar spelet rollerna','How the game assigns roles'));
    if(!truth)node(head,'p',t('Välj vem som kan ha varje roll. Låt Alla stå kvar om kön inte spelar någon roll.','Choose who can fill each role. Leave Anyone selected if gender does not matter.'));
    const descriptions=[
      truth?t('Har turen och svarar på frågan.','Takes the turn and answers the question.'):t('Har turen och utför uppdraget.','Takes the turn and performs the dare.'),
      truth?t('Den som frågan handlar om.','The person the question refers to.'):t('Den andra spelaren i uppdraget.','The second player in the dare.'),
      t('En tredje spelare, skild från A och B.','A third player, different from A and B.')
    ];
    descriptions.slice(0,n).forEach((description,i)=>{
      const line=node(head,'div','','role-line');
      badge(line,i);
      const text=node(line,'div');
      node(text,'strong',t('Spelare ','Player ')+'ABC'[i]);
      node(text,'div',description);
      if(truth)return;
      const group=node(head,'div','','role-gender');
      group.setAttribute('role','group');
      group.setAttribute('aria-label',t('Könskrav för spelare ','Gender requirement for player ')+'ABC'[i]);
      const current=roleGender(i);
      choices().slice(0,3).forEach((label,j)=>{
        button(group,label,()=>{
          editRole(i,genders[j]);
          render();
        },current===genders[j]);
      });
      if(i===0 && current==='woman_or_bi_man')
        node(head,'small',t('Befintligt krav behålls tills du väljer något annat. ','Existing requirement retained until changed. ')+choices()[3]);

    });
    node(head,'aside',n===1?t('Bara A nämns. Spelet väljer ändå en medspelare, så gruppen behöver minst två personer.','Only A is named. The game still selects another player, so the group needs at least two people.'):
      truth?t('Spelet byter ut brickorna mot namn. Det är A:s personliga veton som styr frågan.','The game replaces chips with names. A’s personal vetoes apply to the question.'):
      t('Spelet väljer olika personer när kortet dras och kontrollerar deras veton.','The game picks distinct players when the card is drawn and checks their vetoes.'));
  }
  const punctuation=/^[,.;:!?…%)\]}]/u;
  const writingExamples = {
    dare: [
      [ // Level 1
        ["Välj halsen, kinden eller handen och visa hur du skulle kyssa någon där.", "Pick the neck, cheek, or hand and show how you would kiss someone there."],
        ["Låt spelare B bestämma om du ska kyssa B på halsen, kinden eller handen.", "Let player B decide whether you kiss them on the neck, cheek, or hand."],
        ["Låt spelare C välja mellan halsen, kinden och handen. Kyss spelare B där C valde.", "Let player C choose the neck, cheek, or hand. Kiss player B where C picked."]
      ],
      [ // Level 2
        ["Visa med bara tungan hur du skulle inleda en passionerad hångelstund.", "Using only your tongue, show how you’d start a passionate make-out session."],
        ["Ge spelare B en passionerad hångelstund där ni bara får använda tungorna.", "Make out passionately with player B, using only your tongues."],
        ["Hångla passionerat med spelare B och sedan med spelare C. Ni får bara använda tungorna.", "Make out passionately with player B and then player C, using only your tongues."]
      ],
      [ // Level 3
        ["Inta din favoritställning för penetration och visa vilken rytm du vill ha.", "Get into your favourite position for penetration and show the rhythm you want."],
        ["Penetrera spelare B i valfri ställning tills ni hittar en perfekt rytm.", "Penetrate player B in any position until you find the perfect rhythm."],
        ["Låt spelare C välja ställning. Penetrera spelare B i den ställningen tills ni hittar en perfekt rytm.", "Let player C choose the position. Penetrate player B in that position until you find the perfect rhythm."]
      ],
      [ // Level 4
        ["Smörj in en analplugg med glidmedel, för in den i dig själv och behåll den under uppdraget.", "Lube a butt plug, insert it into yourself, and keep it in for the dare."],
        ["Smörj in en analplugg med glidmedel, för in den djupt i spelare B och beordra B att behålla den under hela akten.", "Lube a butt plug, insert it deep into player B, and order them to keep it in for the whole act."],
        ["Låt spelare B styra tempot medan spelare C ger dig oralsex och du smeker B. När B säger till byter du och C plats.", "Let player B set the pace while player C gives you oral sex and you touch B. When B says so, swap places with C."]
      ]
    ],
    truth: [
      [ // Level 1
        ["Har du någonsin låtsats att din telefon ringt för att ta dig ur en stel situation?", "Have you ever pretended your phone was ringing to get out of an awkward situation?"],
        ["Har du någonsin låtsats att din telefon ringt för att ta dig ur en stel situation med spelare B?", "Have you ever pretended your phone was ringing to get out of an awkward situation with player B?"],
        ["Har du någonsin låtsats att din telefon ringt för att ta dig ur en stel situation med spelare B och C?", "Have you ever pretended your phone was ringing to get out of an awkward situation with players B and C?"]
      ],
      [ // Level 2
        ["Hur länge uppskattar du att oralsex pågår innan det övergår i penetration?", "How long do you like oral sex to go on before moving on to penetration?"],
        ["Hur länge skulle du vilja att oralsex med spelare B pågår innan ni går över till penetration?", "How long would you want oral sex with player B to go on before moving on to penetration?"],
        ["Hur länge uppskattar du att oralsex pågår innan det övergår i penetration, och vem av spelare B och C tror du föredrar samma tempo som du?", "How long do you like oral sex to go on before moving on to penetration, and which of players B and C do you think prefers your pace?"]
      ],
      [ // Level 3
        ["Har du någonsin tänt på att bli betraktad av främlingar eller vänner medan du har sex?", "Have you ever been turned on by strangers or friends watching you have sex?"],
        ["Skulle du tända på att spelare B tittade på medan du har sex?", "Would you get turned on by player B watching you have sex?"],
        ["Om du hade en trekant med spelare B och C, vem skulle du vilja ligga med först, och vad skulle du vilja att den andra gjorde under tiden?", "If you had a threesome with players B and C, who would you want to have sex with first, and what would you want the other person to do in the meantime?"]
      ],
      [ // Level 4
        ["Tänder du på att få bröstvårtorna klämda med metallklämmor tills smärtan pulserar?", "Does having your nipples pinched with metal clamps until the pain throbs turn you on?"],
        ["Tänder du på tanken att spelare B klämmer dina bröstvårtor med metallklämmor tills smärtan pulserar?", "Does the thought of player B pinching your nipples with metal clamps until the pain throbs turn you on?"],
        ["Om spelare B fick dominera dig och spelare C i sängen, vad skulle du helst vilja att B beordrade dig att göra med C?", "If player B got to dominate you and player C in bed, what would you most want B to order you to do with C?"]
      ]
    ]
  };
  function writingExample(n) {
    const levels = truth ? writingExamples.truth : writingExamples.dare;
    const examples = levels[level.selectedIndex] || levels[0];
    const [sv, en] = examples[n - 1] || examples[0];
    return t('Exempel: ' + sv, 'Example: ' + en);
  }
  function writing(n) {
    node(head,'p',t('Skriv fritt och tryck på en bricka där namnet ska stå. A läggs till först om du inte placerar A själv.','Write freely and tap a chip to place a name. A is added at the start unless you place A yourself.'));
    const row=node(head,'div','','choices chips');
    const editor=node(head,'div','','chip-editor');
    editor.contentEditable='true';
    editor.setAttribute('role','textbox');
    editor.setAttribute('aria-multiline','true');
    editor.setAttribute('aria-label',truth?t('Din fråga','Your question'):t('Ditt uppdrag','Your dare'));
    editor.dataset.hint = writingExample(n);
    const {keys,roleOf,pattern}=DareRoleWords;
    const words=['',t('Namn i ägarform','Possessive name'),englishCard()?'they':'han/hon',
      englishCard()?'them':'honom/henne',englishCard()?'their':'hans/hennes'];
    const label=key=>words[keys[roleOf(key)].indexOf(key)] || t('Spelare ','Player ')+'ABC'[roleOf(key)];
    function chip(token) {
      const key=token.slice(1,-1).toUpperCase();
      const el=document.createElement('span');
      el.className='inline-chip player-'+roleOf(key);
      el.contentEditable='false';
      el.dataset.token=token;
      el.textContent=(keys[roleOf(key)][0]===key?'':'ABC'[roleOf(key)]+' · ')+label(key);
      return el;
    }
    function fragment(text) {
      const result=document.createDocumentFragment();
      let offset=0;
      for(const match of text.matchAll(pattern)){
        if(match.index>offset)result.append(text.slice(offset,match.index));
        result.append(chip(match[0]));
        offset=match.index+match[0].length;
      }
      if(offset<text.length)result.append(text.slice(offset));
      return result;
    }
    editor.append(fragment(input.value));
    editor.inputMode='text';
    const menu=node(head,'div','','name-menu');
    node(head,'small',t('Tryck på ett namn i texten för att växla mellan namn och ägarform.','Tap a name in the text to switch between its normal and possessive forms.'));
    menu.setAttribute('role','group');
    function showNameForms(current){
      menu.replaceChildren();
      if(!current)return;
      const key=current.dataset.token.slice(1,-1).toUpperCase();
      const i=roleOf(key);
      if(keys[i].indexOf(key)>1)return;
      const examplesByKey=DareRoleWords.values(examples(),englishCard());
      menu.setAttribute('aria-label',label(keys[i][0]));
      keys[i].slice(0,2).forEach((form,index)=>{
        const choice=button(menu,'',()=>{
          const replacement=chip('['+form+']');
          current.replaceWith(replacement);
          menu.replaceChildren();
          focusWriting();
          const range=document.createRange();
          afterChip(range,replacement);
          placeCaret(range);
          sync();
        },key===form);
        choice.onmousedown=event=>event.preventDefault();
        node(choice,'span',index?words[1]:t('Namn','Name'));
        node(choice,'strong',examplesByKey[form]);
      });
      menu.scrollIntoView({block:'nearest'});
    }
    editor.addEventListener('keydown',event=>{
      if(event.key==='Escape')menu.replaceChildren();
    });
    let caret;
    function containingChip(node){
      return (node?.nodeType===Node.TEXT_NODE ? node.parentElement : node)?.closest?.('.inline-chip');
    }
    function afterChip(range,chip){
      const next=chip.nextSibling;
      if(next?.nodeType===Node.TEXT_NODE) range.setStart(next,next.data.startsWith(' ')?1:0);
      else range.setStartAfter(chip);
      range.collapse(true);
    }
    function placeCaret(range){
      const selection=getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      caret=range.cloneRange();
    }
    // Focus synchronously inside the tap, before mobile user activation expires.
    function focusWriting(){
      editor.focus();
      navigator.virtualKeyboard?.show?.();
    }
    editor.addEventListener('pointerdown',event=>{
      if(containingChip(event.target) && event.button===0) event.preventDefault();
    });
    editor.addEventListener('click',event=>{
      const chip=containingChip(event.target);
      if(!chip){menu.replaceChildren();return;}
      event.preventDefault();
      focusWriting();
      const range=document.createRange();
      afterChip(range,chip);
      placeCaret(range);
      showNameForms(chip);
    });
    function remember(){
      const selection=getSelection();
      if(selection.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer))
      {
        caret=selection.getRangeAt(0).cloneRange();
        const chip=containingChip(caret.startContainer);
        if(caret.collapsed && chip) afterChip(caret,chip);
      }
    }
    for(const event of ['keyup','mouseup','touchend','blur','focusout']) editor.addEventListener(event,remember);
    function sync(){
      menu.replaceChildren();
      const copy=editor.cloneNode(true);
      for(const token of copy.querySelectorAll('[data-token]')) token.replaceWith(token.dataset.token);
      for(const br of copy.querySelectorAll('br')) br.replaceWith(br.nextSibling?'\n':'');
      input.value=copy.textContent;
      input.dispatchEvent(new Event('input'));
      remember();
    }
    function insert(text,isName=false){
      remember();
      focusWriting();
      const range=caret||document.createRange();
      if(!caret){range.selectNodeContents(editor);range.collapse(false)}
      range.deleteContents();
      if(isName) {
        const before=range.cloneRange(),after=range.cloneRange();
        before.setStart(editor,0);
        after.setEnd(editor,editor.childNodes.length);
        if(/[\p{L}\p{N}’]$/u.test(before.toString())) text=' '+text;
        const right=after.toString();
        if(!/^\s/.test(right) && !punctuation.test(right)) text+=' ';
      }
      const content=fragment(text);
      const last=content.lastChild;
      if(!last)return;
      range.insertNode(content);
      // Keep the caret inside the text node after a non-editable chip.
      if(last.nodeType===Node.TEXT_NODE) range.setStart(last,last.length);
      else afterChip(range,last);
      range.collapse(true);
      placeCaret(range);
      sync();
    }
    editor.oninput=sync;
    // Keep chips intact when copying within the editor.
    editor.oncopy=e=>{
      const selection=getSelection();
      if(!selection.rangeCount || selection.isCollapsed)return;
      const part=selection.getRangeAt(0).cloneContents();
      for(const token of part.querySelectorAll('[data-token]')) token.replaceWith(token.dataset.token);
      e.clipboardData.setData('text/plain',part.textContent);
      e.preventDefault();
    };
    editor.onpaste=e=>{e.preventDefault();insert(e.clipboardData.getData('text/plain'))};
    editor.ondrop=e=>e.preventDefault();
    editor.onbeforeinput=e=>{
      // Consume the automatic space before punctuation or a manually typed space.
      if(e.inputType==='insertText' && e.data && !e.isComposing && getSelection().isCollapsed){
        const selection=getSelection();
        const text=selection.anchorNode;
        if(text?.nodeType===Node.TEXT_NODE && selection.anchorOffset===1 &&
           text.data.startsWith(' ') && text.previousSibling?.dataset?.token){
          if(e.data===' '){e.preventDefault();return}
          if(punctuation.test(e.data) || e.data.startsWith(' ')){
            e.preventDefault();
            text.deleteData(0,1);
            insert(e.data);
            return;
          }
        }
      }
      if(['insertParagraph','insertLineBreak'].includes(e.inputType)){e.preventDefault();insert('\n')}
      if(e.inputType.startsWith('format'))e.preventDefault();
    };
    function nameButton(parent,key) {
      const b=button(parent,'',()=>insert('['+key+']',true));
      b.onmousedown=e=>e.preventDefault();
      badge(b,roleOf(key));
      node(b,'span',label(key));
    }
    ['ACTIVE','TARGET','PARTNER'].slice(0,n).forEach(key=>nameButton(row,key));
    const more=node(head,'section','','player-forms');
    node(more,'strong',t('Fler sätt att nämna spelarna','More ways to refer to players'));
    node(more,'p',t('Välj spelarens bokstav på raden för ordet du vill infoga.','Choose the player’s letter beside the word you want to insert.'));
    for(let j=1;j<words.length;j++){
      const row=node(more,'div','','form-row');
      node(row,'span',words[j]);
      keys.slice(0,n).forEach((forms,i)=>{
        const key=forms[j];
        const b=button(row,'',()=>insert('['+key+']',true));
        b.className='player-'+i;
        b.onmousedown=e=>e.preventDefault();
        b.setAttribute('aria-label','ABC'[i]+' · '+words[j]);
        b.textContent='ABC'[i];
      });
    }
    cardFace(n);
  }

  function go(next) {
    savedMessage='';
    step = next;
    render();
    modes.scrollIntoView({block:'start'});
  }
  function requirements() {
    const limits=node(head,'details','','limits');
    limits.open=Boolean((truth && (gender ?? previous().answererGender)) || (minimum ?? previous().minPlayers));
    const limitTitle=node(limits,'summary',!truth?t('Hur många måste vara med i spelet?','How many people need to be in the game?'):t('Behövs en särskild grupp eller spelare?','Does this need a particular group or player?'));
    node(limits,'p',!truth?t('Räkna alla i gruppen, även de som bara tittar på. Lämna fältet tomt så avgör spelet hur många som behövs utifrån rollerna och korttexten.','Count everyone, including spectators. Leave this blank to let the game decide based on the roles and card text.'):t('Lämna öppet om alla kan få kortet. Spelet räknar själv ut hur många som behövs för rollerna.','Leave open if anyone can draw this card. The game accounts for the required roles.'));
    let select;
    if(truth){
      select=node(node(limits,'label',t('Vem kan svara?','Who can answer?')),'select');
      choices().forEach((label,i) => select.add(new Option(label,genders[i])));
      select.value = gender ?? previous().answererGender ?? '';
      select.onchange = () => gender = select.value;
    }
    const min = node(node(limits,'label',t('Minst så många i gruppen','Minimum group size')),'input');
    min.type='number';
    min.min=1;
    min.placeholder=t('Automatiskt','Automatic');
    min.value=minimum ?? previous().minPlayers ?? '';
    min.oninput=() => minimum = min.validity.badInput ? 'invalid' : min.value;
    const status=node(limitTitle,'span');
    if(!truth)node(limitTitle,'span',t(
      'Ska A och B göra något inför två åskådare? Välj 4. Då kan kortet bara dras om minst fyra spelar. Åskådarna får inga egna roller.',
      'Should A and B perform for two spectators? Choose 4. The card can only be drawn with at least four players. Spectators get no assigned roles.'
    ),'group-example');
    const updateStatus=()=>{
      status.textContent=(truth?select.selectedOptions[0]?.textContent+' · ':'')+(min.value?t('Minst ','At least ')+min.value:t('Automatisk gruppstorlek','Automatic group size'));
    };
    select?.addEventListener('change',updateStatus);
    min.addEventListener('input',updateStatus);
    updateStatus();
    node(head,'p',truth ? t('Frågans taggar styr svararens veton.','Question tags control the answerer’s vetoes.') :
      t('Kontrollera förslagen. Spelet prövar allas veton och kan också kräva utrustning utifrån texten.','Check suggestions. The game checks everyone’s vetoes and may also require equipment based on the text.'));
    document.querySelectorAll('.tags-container:not(.dare-tags-container) .tags-grid').forEach((grid,i) => {
      const details=node(head,'details');
      const title=node(details,'summary');
      const list=node(details,'div','','tags');
      const boxes=[...grid.querySelectorAll('.tag-check')];
      const refresh=()=>{
        const selected=boxes.filter(b=>b.checked).map(b=>b.parentElement.textContent.trim());
        title.textContent=(i ? t('Vad behöver ni ha till hands?','What do you need on hand?') : t('Vad handlar kortet om?','What topics does the card cover?'));
        node(title,'span',selected.join(', ') || t('Inga valda','None selected'));
      };
      refresh();
      details.open=boxes.some(b=>b.checked);
      boxes.forEach(box=>{
        const label=node(list,'label',box.parentElement.textContent.trim());
        const proxy=node(label,'input');
        label.prepend(proxy);
        proxy.type='checkbox';
        proxy.checked=box.checked;
        proxy.onchange=()=>{
          box.checked=proxy.checked;
          box.dispatchEvent(new Event('change'));
          refreshPairs();
          refresh();
        };
      });
    });
  }
  function render() {
    $('.composer').append(panel);
    layout();
    root.classList.toggle('guided',guided);
    root.dataset.step=step;
    modes.replaceChildren();
    head.replaceChildren();
    body.replaceChildren();
    for (const mode of [true,false]) button(modes,mode?t('Enkelt läge','Guided Creator'):t('Avancerat läge','Advanced Creator'),()=>{
      guided=mode;
      hidePreview();
      render();
    },guided===mode);
    advancedPairs.replaceChildren();
    if (!guided){refreshPairs();return;}
    const titles=[t('Vilken nivå passar leken?','Which level fits your deck?'),t('Vilka är med?','Who takes part?'),truth?t('Vad vill du fråga?','What would you like to ask?'):t('Vad ska spelaren göra?','What should the player do?'),t('Vad behöver spelet veta?','What should the game know?'),t('Ser kortet bra ut?','How does the card look?')];
    if(savedMessage && step===0){
      const notice=node(head,'aside',savedMessage);
      notice.setAttribute('role','status');
    }
    const page=step;
    const bar=node(head,'div','','segments');
    titles.forEach((title,i)=>node(bar,'i','',i<=step?'filled':''));
    node(head,'small',t('STEG ','STEP ')+(step+1)+t(' AV ',' OF ')+titles.length);
    node(head,'h3',titles[step]);
    const c=composeCard(input.value);
    const n=count || roles(c.text);
    const extra=Object.fromEntries(Object.entries(c).filter(([key])=>!['text','id','language','tags','minPlayers','answererGender','tagOverrides'].includes(key)));
    if(!truth){delete extra.anatomyRequirements;delete extra.sexualPairs;}
    if (Object.keys(extra).length) node(head,'small',t('Extra regler bevaras. Se granskningen.','Extra rules retained. See review.'));
    if (step===0) {
      node(head,'p',t('Nivån gäller alla kort i leken.','The level applies to the whole deck.'));
      const grid=node(head,'div','','levels');
      const descriptions=[
        t('Lär känna varandra med en lättsam start.','Get to know each other with a light start.'),
        t('Lite mer personligt och flirtigt.','More personal and playful.'),
        t('Intimare och mer utmanande.','More intimate and challenging.'),
        t('Högsta intensitet. Stäm av allas gränser.','Highest intensity. Check everyone’s boundaries.')
      ];
      [...level.options].forEach((option,i)=>{
        const b=button(grid,'',()=>{
          level.selectedIndex=i;
          level.dispatchEvent(new Event('change'));
        },level.selectedIndex===i);
        node(b,'strong',option.textContent);
        node(b,'span',descriptions[i]);
      });
      node(head,'aside',deckDares.length?t('Byter du nivå ändras även korten som redan ligger i leken.','Changing level also affects the cards already in this deck.'):t('Du kan döpa leken och öppna sparade lekar under Min kortlek.','Name your deck or open a saved one under My deck.'));
    }
    if(step===1) participants(n);
    if(step===2) writing(n);
    if (step===3){requirements();showPairs(head,c);}
    if (step===4) {
      cardFace(n);
      const summary=node(body,'section');
      const labels=new Map([...document.querySelectorAll('.tag-check')].map(b=>[b.value,b.parentElement.textContent.trim()]));
      node(summary,'strong',level.selectedOptions[0].textContent+' · '+c.language.toUpperCase());
      node(summary,'p',[t('Den som har turen','Current player'),t('andra spelaren','second player'),t('tredje spelaren','third player')].slice(0,roles(c.text)).join(' + '));
      if(!truth)node(summary,'p',roleNames.slice(0,n).map((_,i)=>'ABC'[i]+' · '+(choices()[genders.indexOf(roleGender(i))]||'?')).join('  /  '));
      node(summary,'p',(truth?(choices()[genders.indexOf(c.answererGender||'')]||'?')+' · ':'')+t('Minst ','At least ')+Math.max(2,roles(c.text),c.minPlayers||0)+t(' i gruppen. Texten kan kräva fler.',' in the group. Text may require more.'));
      node(summary,'p',(truth?t('Taggar','Tags'):t('Taggar och utrustning','Tags and equipment'))+' · '+(c.tags.map(k=>labels.get(k)||k).join(', ')||'—'));
      if(!truth && (n===3 || c.sexualPairs?.length)){
        const names=DareRoleWords.pairsFor(c).filter(Array.isArray).map(pairLabel);
        node(summary,'p',t('Par som kontrolleras · ','Pairs checked · ')+(names.join(', ')||t('Inga','None')));
      }
      const off=Object.keys(c.tagOverrides||{}).filter(k=>!c.tagOverrides[k]);
      if(off.length) node(summary,'p',t('Bortvalda förslag · ','Excluded suggestions · ')+off.map(k=>labels.get(k)||k).join(', '),'warning');
      const fields={
        optionalEquipment:t('Valfri utrustning','Optional equipment'),
        equipmentAlternatives:t('Minst ett per grupp','At least one per group'),
        sexualPairs:t('Par','Pairs'),anatomyRequirements:t('Kroppsliga krav','Anatomy requirements'),
        penetrationRules:t('Rollkrav','Role requirements')
      };
      const readable=value=>{
        if(Array.isArray(value)) return value.map(readable).join(' · ');
        if(value && typeof value==='object') return Object.entries(value).map(([k,v])=>k+' '+readable(v)).join(', ');
        return ({active:'A',target:'B',partner:'C'})[value] || labels.get(value) || String(value);
      };
      for(const [k,v] of Object.entries(extra)) {
        if(!Object.hasOwn(fields,k)) continue;
        const description=k==='equipmentAlternatives' && Array.isArray(v)
          ? v.map(group=>Array.isArray(group)?group.map(readable).join(t(' eller ',' or ')):'?').join(' + ')
          : readable(v);
        if(description) node(summary,'p',fields[k]+' · '+description);
      }
      if(Object.keys(extra).some(k=>!Object.hasOwn(fields,k)))
        node(summary,'small',t('Övriga importerade fält sparas med kortet.','Other imported fields stay with the card.'));
      if(issue(c)) node(summary,'p',issue(c),'warning');
    }
    const nav=node(body,'nav');

    if(page) button(nav,t('← Tillbaka','← Back'),()=>go(page-1));
    if(step!==4) button(nav,t('Nästa →','Next →'),()=>{
      if(step===2 && (!input.value.trim() || (count && count!==roles(input.value)))) {
        const warning=head.querySelector('.warning') || node(head,'p','','warning');
        warning.textContent=issue(composeCard(input.value));
        warning.setAttribute('role','alert');
        warning.scrollIntoView({block:'nearest'});
        return;
      }
      go(page+1);
    }).className='primary';
    else button(nav,$('.btn-gen').textContent,()=>{
      const editing=editingIndex!==null;
      generateJSON();
      if(!input.value){
        savedMessage=editing?t('Kortet är uppdaterat.','Card updated.'):t('Kortet ligger nu i Min kortlek. Spara leken där innan du stänger.','Card added to My deck. Save the deck there before closing.');
        modes.scrollIntoView({block:'start'});
      }
    }).className='primary';
  }
  level.addEventListener('change',render);
  input.addEventListener('input',()=>{
    if(!guided)count=undefined;
    if(guided && step===2) {
      preview();
      head.querySelector('.warning')?.remove();
    }
  });
  document.addEventListener('change',event=>{
    if(!guided && event.target.matches('.tag-check'))refreshPairs();
  });
  window.addEventListener('storage',render);
  window.addEventListener('load',updateDeck);
  queueMicrotask(render);
  return {
    apply,refreshPairs,
    dirty:()=>pairEdit!==undefined || roleEdits.size>0 || minimum!==undefined || gender!==undefined,
    validate(c){const error=issue(c); if(error) alert(error); return !error},
    reset(){pairEdit=undefined;roleEdits.clear();sampleMen.fill(false);savedMessage='';originalTags=count=minimum=gender=undefined;step=0;queueMicrotask(render)},
    edit(){if(!truth)roleNames.forEach((_,i)=>sampleMen[i]=roleGender(i)==='man');admin.open=false;originalTags=tagState();step=2;queueMicrotask(()=>{render();if(guided)modes.scrollIntoView()})}
  };
})();
