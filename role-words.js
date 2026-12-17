/* Each row is the name, possessive name, subject, object and possessive pronoun. */
window.DareRoleWords = (() => {
  const keys = [
    ['ACTIVE','ACTIVE_POSSESSIVE','ACTIVE_SUBJECT','ACTIVE_HEN','ACTIVE_HENS'],
    ['TARGET','TARGETS','SUBJECT','HEN','HENS'],
    ['PARTNER','PARTNER_POSSESSIVE','PARTNER_SUBJECT','PARTNER_HEN','PARTNER_HENS']
  ];
  const tokens = keys.flat();
  const pattern = new RegExp('\\[(' + tokens.join('|') + ')\\]', 'gi');
  const partner = new RegExp('\\[(?:' + keys[2].join('|') + ')\\]', 'i');
  const roleOf = key => keys.findIndex(row => row.includes(key));
  function values(players,en) {
    const result = {};
    players.forEach((player,i)=>{
      const name = player?.name || '';
      const male = player?.gender === 'man';
      const owner = name + (en ? (/s$/i.test(name) ? '’' : '’s') : (/[sxz]$/i.test(name) ? '' : 's'));
      const forms = [name,owner,en?'they':male?'han':'hon',en?'them':male?'honom':'henne',en?'their':male?'hans':'hennes'];
      keys[i].forEach((key,j)=>result[key]=forms[j]);
    });
    return result;
  }
  function render(text,players,en,escape) {
    const words=values(players,en);
    return escape(text).replace(pattern,(_,raw)=>{
      const key=raw.toUpperCase();
      const word=escape(words[key]);
      return keys[roleOf(key)].indexOf(key)<2 ? '<span class="gold-name">'+word+'</span>' : word;
    });
  }
  // Pair order is irrelevant: the engine checks both players' preferences.
  const allPairs=[['active','target'],['active','partner'],['target','partner']];
  const intimateTags=new Set(['oral','masturbation','penetration','genitals','sex_toys','anal']);
  function pairsFor(card){
    const triple=partner.test(card.text);
    const explicit=card.sexualPairs;
    // Preserve explicit solo rules on existing cards without a third participant.
    if(Array.isArray(explicit) && (explicit.length || !triple))return explicit;
    if(!(card.tags||[]).some(tag=>intimateTags.has(tag)))return [];
    return triple ? allPairs : [allPairs[0]];
  }
  return {keys,pattern,partner,roleOf,values,render,allPairs,pairsFor};
})();
