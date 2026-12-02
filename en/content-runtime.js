/* Stable element identities allow repeated edits, undo and live updates. */
(function () {
  // Keep the shared template navigation focused on Work and Contact.
  // CSS also covers the server markup while Framer hydrates its menu.
  const navigationStyle = document.createElement('style');
  navigationStyle.id = 'portfolio-primary-navigation';
  navigationStyle.textContent = `
    footer [data-portfolio-footer-link] { display:inline-flex!important; align-items:center; width:max-content!important; max-width:100%; height:auto!important; flex:none!important; white-space:nowrap!important; color:#111!important; font-family:Inter,sans-serif!important; font-size:14px!important; line-height:1.5!important; text-decoration:none!important; }
    footer [data-portfolio-footer-link]:hover { opacity:.6; }
    footer [data-portfolio-footer-link]:focus-visible { outline:1px solid currentColor; outline-offset:4px; }
    nav.framer-cSZEg :is(a.framer-1gci7t5,a.framer-1f6tv5q),
    .framer-juKxq [data-framer-name="Mobile Menu"] :is(a[data-framer-name="Menu Item B"],a[data-framer-name="Menu Item C"]),
    .wr-header nav :is(a[href="/studio"],a[href="/feed"]),
    #wr-mobile-nav :is(a[href="/studio"],a[href="/feed"]) { display:none!important; }
    @media(min-width:810px) {
      nav.framer-cSZEg [data-framer-name="Desktop Menu"] { justify-content:flex-end!important; gap:64px!important; }
      .wr-header nav { justify-content:flex-end!important; gap:64px!important; }
    }
  `;
  document.head.appendChild(navigationStyle);
  const STATIC_MODE = document.documentElement.dataset.portfolioStatic === 'true';
  const SEL = 'p,h1,h2,h3,h4,h5,h6,a,li,blockquote,figcaption,button,label,span[data-framer-component-type],div[data-framer-component-type]';
  const originals = new WeakMap(), mediaOriginals = new WeakMap();
  let data, entries = [], timer, lastOutline = '';
  function hash(s) { let h = 5381; for (let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h.toString(16); }
  function routeKey() {
    if(STATIC_MODE && document.documentElement.dataset.portfolioRoute)return document.documentElement.dataset.portfolioRoute;
    const p=location.pathname;
    if (p==="/en/" || /\/live\/(?:index|home(?:\.raw)?)\.html$/.test(p)) return "/en/";
    const m=p.match(/\/live\/(.+)\.html$/);
    if(m) return "/en/"+m[1].replace(/^legal-(terms|privacy)$/, (_,v)=>'legal/'+(v==='terms'?'terms-of-service':'privacy-policy'));
    return p.replace(/\/$/,'') || "/en/";
  }
  function visible(el) { const r=el.getBoundingClientRect(); return r.width>=8 && r.height>=6; }
  function section(el) {
    const root=el.closest('[data-framer-name="Main Container"]');
    if(root) { let n=el; while(n.parentElement && n.parentElement!==root) n=n.parentElement; return n; }
    return el.closest('section,header,footer,nav') || el.parentElement;
  }
  const previewMotion=new Map();
  function portfolioScatterOffset(node, containerLeft, viewportWidth, viewportHeight, sourceOffset, spread, index) {
    if (spread <= 0) return { x: 0, y: 0 };
    // All words share a travel radius; only their directions vary.
    const radius = Math.min(spread * 0.42, viewportWidth * 0.30, viewportHeight * 0.62) * 1.15;
    const directions = [-110, -18, 120, 45, -100, -130, 55, -70, 115, 55, -60];
    const angle = index < directions.length ? directions[index] * Math.PI / 180 : Math.atan2(sourceOffset.y, sourceOffset.x);
    const width = node.offsetWidth;
    const left = containerLeft + node.offsetLeft;
    const minimumX = Math.max(-radius, -width * 0.3 - left);
    const maximumX = Math.min(radius, viewportWidth - width * 0.7 - left);
    const verticalBias = 1.10;
    const directionLength = Math.hypot(Math.cos(angle), Math.sin(angle) * verticalBias);
    const x = Math.max(minimumX, Math.min(maximumX, Math.cos(angle) / directionLength * radius));
    // Edge adjustments change direction, not the distance a word travels.
    const y = (Math.sin(angle) < 0 ? -1 : 1) * Math.sqrt(Math.max(0, radius * radius - x * x));
    return { x, y };
  }
  const wordOffsets=[[-950,130],[116,98],[654,710],[407,434],[252,-164],[-191,186],[899,-353],[338,-564],[8,687],[-422,-744],[-793,113],[-568,432],[520,169],[96,-441]];
  function updatePreviewMotion() {
    previewMotion.forEach((items,el)=>{
      if(!el.isConnected){previewMotion.delete(el);return;}
      const rect=el.getBoundingClientRect();
      const progress=Math.max(0,Math.min(1,(innerHeight-rect.top)/(innerHeight/2)));
      const bounded=routeKey()==="/en/" && el.matches('h3') && el.closest('[data-framer-name="Scramble"]');
      items.forEach((item,index)=>{
        const offset=wordOffsets[index%wordOffsets.length];
        const scatter=bounded?portfolioScatterOffset(item.node,rect.left,document.documentElement.clientWidth,innerHeight,{x:offset[0],y:offset[1]},1000,index):{x:offset[0],y:offset[1]};
        item.node.style.transform=`translate(${scatter.x*(1-progress)}px, ${scatter.y*(1-progress)}px)`;
      });
    });
  }
  function captureText(el, text) {
    const spans=Array.from(el.children);
    const motion=spans.length>1 && spans.every(node=>node.tagName==='SPAN' && node.style.transform);
    const original={text,nodes:Array.from(el.childNodes),motion:motion?spans.map(node=>({node,text:node.textContent,display:node.style.display})):null};
    // Keep nested font styles, responsive classes and animation wrappers.
    // A plain text replacement would discard the typography on those nodes.
    if (!motion && el.childNodes.length) {
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      original.slots=[];
      let node;
      while((node=walker.nextNode())) {
        if(!node.nodeValue.trim() || node.parentElement.closest('svg,script,style'))continue;
        const wrapper=node.parentElement;
        const hideable=wrapper.tagName==='SPAN' && wrapper.childNodes.length===1;
        original.slots.push({node,text:node.nodeValue,wrapper:hideable?wrapper:null,display:wrapper.style.display});
      }
    }
    if(parent!==window && original.motion)previewMotion.set(el,original.motion);
    return original;
  }
  function setNodeText(node, value) {
    if(node.childNodes.length===1 && node.firstChild.nodeType===Node.TEXT_NODE)node.firstChild.nodeValue=value;
    else if(!node.childNodes.length && value)node.appendChild(document.createTextNode(value));
  }
  function cardLabel(el, page) {
    if (!el.matches('h1,h2,h3,h4,h5,h6')) return;
    const link=el.closest('a[href]');
    if (!link?.querySelector('img')) return;
    const url=new URL(link.href,location.href);
    if (url.origin!==location.origin) return;
    const key=url.pathname.replace(/^\/en(?=\/|$)/,'').replace(/^\/live\//,"/en/").replace(/\.html$/,'');
    const target=(page.projectRoutes?.[key] || key).split(/[?#]/)[0].replace(/^\/en(?=\/|$)/, '');
    const label=page.projectLabels?.[target] || page.projectLabels?.[key];
    return label?.includes('\n') ? label : undefined;
  }
  function projectSummary(el, page) {
    if (!page.projectSummaries || !el.matches('p')) return;
    const link = el.closest('a[href]');
    if (!link?.querySelector('img')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    const key = url.pathname.replace(/^\/en(?=\/|$)/, '').replace(/^\/live\//, "/en/").replace(/\.html$/, '');
    const target = (page.projectRoutes?.[key] || key).split(/[?#]/)[0].replace(/^\/en(?=\/|$)/, '');
    return page.projectSummaries[target];
  }
  const labelCanvas=document.createElement('canvas');
  function fitCardLabel(el, original, lines) {
    const width=el.clientWidth;
    if (!width) return;
    const key=[lines.join('\n'),innerWidth,width,document.fonts?.status].join('|');
    if (original.cardLayout===key) return;
    original.cardLayout=key;
    // Two lines need a little more breathing room than the native single name.
    // Keep its responsive sizing, then reduce further when a long line needs it.
    if (!Object.hasOwn(original,'cardFontSize')) {
      // Infinite-canvas tiles are cloned by the template. Carry their native
      // inline size so a clone never shrinks an already fitted heading again.
      original.cardFontSize=el.hasAttribute('data-cms-card-native-font-size')
        ? el.dataset.cmsCardNativeFontSize : el.style.fontSize;
      el.dataset.cmsCardNativeFontSize=original.cardFontSize;
    }
    el.style.fontSize=original.cardFontSize;
    const style=getComputedStyle(el.querySelector('strong') || el);
    const canvas=labelCanvas.getContext('2d');
    canvas.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const textWidth=Math.max(...lines.map(line=>canvas.measureText(line).width));
    const size=parseFloat(style.fontSize)*Math.min(5/6,width/textWidth*.97);
    el.style.fontSize=size+'px';
  }
  function updateText(el, original, value, restore, isCardLabel=false, semanticSegments=null) {
    // Hydration can replace text/word nodes while retaining the parent element.
    // Rebind those slots before writing, rather than editing detached old nodes.
    const bound = original.motion || original.slots;
    if (bound?.some(item => !el.contains(item.node))) {
      const fresh = captureText(el, original.text);
      for (const kind of ['motion', 'slots']) {
        if (fresh[kind]?.length === original[kind]?.length) fresh[kind]?.forEach((item, index) => {
          item.text = original[kind][index].text;
          item.display = original[kind][index].display;
        });
      }
      fresh.changed = original.changed;
      Object.assign(original, fresh);
      if (!fresh.motion) delete original.motion;
      if (!fresh.slots) delete original.slots;
    }
    if (restore) {
      if (!original.changed) return;
      if (original.motion) original.motion.forEach(item=>{setNodeText(item.node,item.text);item.node.style.display=item.display;item.node.removeAttribute('data-cms-semantic-word');});
      else if(original.slots?.length) original.slots.forEach(item=>{
        if(item.node.nodeValue!==item.text)item.node.nodeValue=item.text;
        if(item.wrapper){item.wrapper.style.display=item.display;item.wrapper.removeAttribute('data-cms-semantic-word');}
      });
      else el.replaceChildren(...original.nodes);
      original.changed=false;
      return;
    }
    if (isCardLabel) {
      const lines=value.split('\n');
      el.dataset.cmsCardLabel='true';
      el.style.whiteSpace='pre-line';
      // Topic covers are pale; use their existing dark ink for readable labels.
      if (value.startsWith("Notes:")) el.style.setProperty('--framer-text-color','#263631');
      // Keep Framer's character nodes and transforms, using its first two
      // animated slots as complete lines instead of rebuilding the heading.
      if (original.slots?.length>=lines.length && original.slots.slice(0,lines.length).every(item=>item.wrapper)) {
        original.slots.forEach((item,index)=>{
          const text=lines[index] || '';
          if (item.node.nodeValue!==text) item.node.nodeValue=text;
          if (item.wrapper) item.wrapper.style.display=index<lines.length?'block':'none';
        });
      } else if (original.slots?.length===1) {
        // The mobile list uses a single bold text node below each image.
        if (original.slots[0].node.nodeValue!==value) original.slots[0].node.nodeValue=value;
      } else if (el.textContent!==value) el.textContent=value;
      original.changed=true;
      fitCardLabel(el,original,lines);
      return;
    }
    // Curated phrases keep names, technical terms and punctuation together.
    // Ignore stale boundaries after a copy edit rather than restoring old text.
    const semanticUnits=Array.isArray(semanticSegments)
      && semanticSegments.length>0
      && semanticSegments.every(part=>typeof part==='string' && part.trim())
      && semanticSegments.join('')===value ? semanticSegments : null;
    if (el.textContent===value && !semanticUnits) return;
    if (original.motion) {
      // Keep the elements owned by Framer Motion, including their scroll bindings.
      // Segment Chinese into words as well as handling space-separated languages.
      const units=semanticUnits || (typeof Intl.Segmenter==='function'
        ? (value.match(/\S+\s*/g) || [value])
        : Array.from(value));
      const count=Math.min(units.length,original.motion.length);
      original.motion.forEach((item,index)=>{
        const from=Math.floor(index*units.length/(count||1));
        const to=Math.floor((index+1)*units.length/(count||1));
        const text=index<count?units.slice(from,to).join(''):'';
        if(item.node.textContent!==text)setNodeText(item.node,text);
        item.node.style.display=index<count?item.display:'none';
        item.node.toggleAttribute('data-cms-semantic-word',Boolean(semanticUnits && index<count));
      });
    } else if (original.slots?.length) {
      const distribute=(slots,text)=>{
        const units=(semanticUnits && text===value ? semanticUnits : null) || (typeof Intl.Segmenter==='function'
          ? (text.match(/\S+\s*/g) || [text])
          : Array.from(text));
        // Intro words are separate flex items; keep closing punctuation
        // attached to the preceding word so it cannot start a new line.
        if(routeKey()==="/en/" && el.closest('[data-framer-name="Intro"],[data-framer-name="Scramble"]')) {
          for(let i=units.length-1;i>0;i--) {
            if(/^[，。！？、；：）】》」』”’]+$/.test(units[i])) {
              units.splice(i-1,2,units[i-1]+units[i]);
            }
          }
        }
        const count=Math.min(units.length,slots.length);
        slots.forEach((item,index)=>{
          const from=Math.floor(index*units.length/(count||1));
          const to=Math.floor((index+1)*units.length/(count||1));
          const text=index<count?units.slice(from,to).join(''):'';
          if(item.node.nodeValue!==text)item.node.nodeValue=text;
          if(item.wrapper){
            item.wrapper.style.display=index<count?item.display:'none';
            item.wrapper.toggleAttribute('data-cms-semantic-word',Boolean(semanticUnits && index<count));
          }
        });
      };
      // Keep each homepage manifesto paragraph in its existing animation group.
      const paragraphs=value.split(/\n\s*\n/);
      const groups=routeKey()==="/en/" && el.closest('[data-framer-name="Scramble"]')
        && paragraphs.length>1 && el.children.length===paragraphs.length
        ? Array.from(el.children).map(group=>original.slots.filter(item=>group.contains(item.node)))
        : null;
      if(groups?.every(slots=>slots.length))groups.forEach((slots,index)=>distribute(slots,paragraphs[index]));
      else distribute(original.slots,value);
    } else el.textContent=value;
    original.changed=true;
  }
  function layoutIntro() {
    const links=Array.from(document.querySelectorAll('a[href]'));
    document.querySelectorAll('[data-framer-name="Intro"] p').forEach(paragraph=>{
      const box=paragraph.getBoundingClientRect();
      if(box.width<8 || box.height<6)return;
      const lineHeight=parseFloat(getComputedStyle(paragraph).lineHeight)||32;
      const name=links.find(link=>{
        const rect=link.getBoundingClientRect();
        const href=new URL(link.href,location.href);
        return href.origin===location.origin && ["/en/", '/live/index.html'].includes(href.pathname)
          && rect.width>0 && rect.width<box.width && Math.abs(rect.left-box.left)<4
          && Math.abs(rect.top-box.top)<lineHeight/2;
      });
      if(!name)return;
      const offset=Math.ceil(name.getBoundingClientRect().right-box.left+12);
      const separateLine=offset>box.width*0.6;
      const first=Array.from(paragraph.querySelectorAll('span')).find(node=>!node.children.length && node.textContent.trim());
      paragraph.style.paddingTop=separateLine?lineHeight+'px':'0px';
      if(first)first.style.marginLeft=separateLine?'0px':offset+'px';
      else {
        paragraph.style.display='block';
        paragraph.style.textIndent=separateLine?'0px':offset+'px';
      }
    });
  }
  function syncHomeProjectLinks(page) {
    if(!page.homeProjectLinks)return;
    const root=document.querySelector('[data-framer-name="Our Services"]');
    if(!root)return;
    if(!root.id)root.id='home-projects';
    entries.forEach(entry=>{
      const action=page.homeProjectLinks[entry.key];
      const heading=entry.el;
      if(!action || !heading.matches('h1,h2,h3,h4,h5,h6') || !root.contains(heading))return;
      const target=heading.parentElement;
      target.classList.add('home-project-heading-target');
      if(heading.getAttribute('data-home-project-href')!==action.href)heading.setAttribute('data-home-project-href',action.href);
      let link=target.querySelector(':scope > a[data-home-project-link]');
      if(!link) {
        link=document.createElement('a');
        link.className='home-project-title-link';
        target.append(link);
      }
      if(link.getAttribute('href')!==action.href)link.setAttribute('href',action.href);
      if(link.getAttribute('data-home-project-link')!==action.href)link.setAttribute('data-home-project-link',action.href);
      if(link.getAttribute('aria-label')!==action.label)link.setAttribute('aria-label',action.label);
      if(link.getAttribute('title')!==action.label)link.setAttribute('title',action.label);
      if(link.hasAttribute('target'))link.removeAttribute('target');
      if(!action.website)return;
      const parent=target.parentElement;
      let official=parent.querySelector(':scope > [data-home-project-official]');
      if(!official) {
        official=document.createElement('div');
        official.className='home-project-official';
        official.dataset.homeProjectOfficial='';
        const label=document.createElement('span');
        label.className='home-project-official-label';
        label.textContent="Website";
        const anchor=document.createElement('a');
        const domain=document.createElement('span');
        domain.dataset.homeProjectDomain='';
        const arrow=document.createElement('span');
        arrow.className='home-project-official-arrow';
        arrow.setAttribute('aria-hidden','true');
        arrow.textContent='↗';
        anchor.append(domain,arrow);
        official.append(label,anchor);
      }
      if(target.nextElementSibling!==official)target.after(official);
      const anchor=official.querySelector('a');
      if(anchor.getAttribute('href')!==action.website.href)anchor.setAttribute('href',action.website.href);
      if(anchor.target!=='_blank')anchor.target='_blank';
      if(anchor.rel!=='noopener noreferrer')anchor.rel='noopener noreferrer';
      const description=action.website.label || "Visit "+action.website.domain+" Official website (opens in new tab)";
      if(anchor.getAttribute('aria-label')!==description)anchor.setAttribute('aria-label',description);
      const domain=anchor.querySelector('[data-home-project-domain]');
      if(domain.textContent!==action.website.domain)domain.textContent=action.website.domain;
    });
  }
  function applyPageCopy(page) {
    syncHomeProjectLinks(page);
    const root=document.querySelector('[data-framer-name="Main Container"]');
    if(root && page.layout?.endAfter) {
      const end=Array.from(root.children).find(node=>node.id===page.layout.endAfter);
      if(end) {
        let after=false;
        Array.from(root.children).forEach(node=>{
          if(after)node.style.setProperty('display','none','important');
          if(node===end)after=true;
        });
      }
    }
    if(page.layout?.focusWeights) {
      const weights=page.layout.focusWeights.map(value=>String(value).padStart(2,'0'));
      const nativeStops=['25','42','83'];
      // Keep the native rolling animation and photo masks on every breakpoint.
      // Mobile uses separate fixed-state counters instead of the sticky one.
      document.querySelectorAll('[data-framer-name="In Numbers"] [data-framer-name^="Digit "]').forEach(column=>{
        const position=column.dataset.framerName==='Digit A'?0:1;
        const digits=Array.from(column.querySelectorAll('p span')).filter(node=>!node.children.length && node.textContent.trim());
        if(digits.length!==10)return;
        digits.forEach((node,index)=>{
          const stop=nativeStops.findIndex(value=>value[position]===String(index));
          const value=stop<0?String(index):weights[stop][position];
          if(node.firstChild?.nodeValue!==value)node.firstChild.nodeValue=value;
        });
      });
      const group=document.querySelector('[data-framer-name="In Numbers"] [data-framer-name="Big Numbers"]');
      Array.from(group?.children || []).filter(node=>node.querySelector('h4')).forEach((section,index)=>{
        if(!weights[index])return;
        section.querySelectorAll('h4').forEach(heading=>heading.dataset.homeFocusWeight=weights[index]);
      });
    } else if(page.layout?.numberLabel) {
      const counters=document.querySelectorAll('[data-framer-name="In Numbers"] [data-framer-name="Sticky"] p');
      let index=0;
      counters.forEach(counter=>{
        const digits=Array.from(counter.querySelectorAll('span')).filter(node=>!node.children.length && node.textContent.trim());
        if(digits.length!==10)return;
        const label=page.layout.numberLabel[index++ % page.layout.numberLabel.length];
        digits.forEach(node=>{if(node.firstChild?.nodeValue!==label)node.firstChild.nodeValue=label;});
      });
    }
    if(page.layout?.hiddenProjectRoutes?.length) {
      const hidden=new Set(page.layout.hiddenProjectRoutes);
      document.querySelectorAll('a[href]').forEach(link=>{
        const url=new URL(link.href,location.href);
        if(url.origin!==location.origin)return;
        const key=url.pathname.replace(/^\/en(?=\/|$)/,'').replace(/^\/live\//,"/en/").replace(/\.html$/,'');
        if(!hidden.has(key))return;
        const parent=link.closest('[data-framer-name]');
        const tile=parent && /^\d+$/.test(parent.dataset.framerName||'') ? parent : link;
        tile.style.setProperty('display','none','important');
        tile.dataset.cmsHiddenProject='true';
      });
    }
    if(page.projectRoutes)document.querySelectorAll('a[href]').forEach(link=>{
      const url=new URL(link.href,location.href);
      if(url.origin!==location.origin)return;
      const key=url.pathname.replace(/^\/en(?=\/|$)/,'').replace(/^\/live\//,"/en/").replace(/\.html$/,'');
      const target=page.projectRoutes[key];
      if(target)link.href=target+url.search+url.hash;
    });
    if(page.projectLabels)document.querySelectorAll('a[href]').forEach(link=>{
      const pathname=new URL(link.href,location.href).pathname;
      const key=pathname.replace(/^\/live\//,"/en/").replace(/\.html$/,'');
      const title=page.projectLabels[key];
      if(!title)return;
      const description=title.replace(/\n/g,' ').replace(/([：:]) +/g,'$1');
      link.title=description;link.setAttribute('aria-label',description);
      link.querySelectorAll('img').forEach(img=>img.alt=description);
    });
    if(page.copyLinks)entries.forEach(entry=>{
      const href=page.copyLinkKeys?.[entry.key] || page.copyLinks[originals.get(entry.el)?.text];
      const link=entry.el.closest('a')||entry.el.querySelector('a');
      if(href&&link)link.href=href;
    });
    const title=page.documentTitle || (page.projectTitle && page.projectTitle+' · Huang');
    if(title) {
      if(window.PortfolioIdentity)window.PortfolioIdentity.update({title,description:page.documentDescription || page.projectIntro});
      else document.title=title;
    }
    if(page.projectWebsite) {
      const intro=entries.find(entry=>entry.key==='6b095a05:1')?.el;
      const container=intro?.parentElement;
      if(container) {
        let link=container.querySelector('[data-project-website]');
        if(!link) {
          link=document.createElement('a');
          link.dataset.projectWebsite='';
          link.className='portfolio-project-website';
          intro.after(link);
        }
        const website=page.projectWebsite;
        if(link.getAttribute('href')!==website.href)link.setAttribute('href',website.href);
        if(link.target!=='_blank')link.target='_blank';
        if(link.rel!=='noopener noreferrer')link.rel='noopener noreferrer';
        const label=website.label+' ↗';
        if(link.textContent!==label)link.textContent=label;
        const description=website.label+"(opens in new tab)";
        if(link.getAttribute('aria-label')!==description)link.setAttribute('aria-label',description);
      }
    }
    if(page.projectAction)entries.forEach(entry=>{
      const original=originals.get(entry.el);
      if(original?.text!=='Live Project' && entry.key!=='e4e7aac:1')return;
      const link=entry.el.closest('a') || entry.el.querySelector('a');
      if(link)link.href=page.projectAction.href;
    });
  }
  function syncPortfolioBranding() {
    document.querySelectorAll('footer p,footer h4').forEach(label => {
      if (!['social', "Explore & contact"].includes(label.textContent.trim().toLowerCase())) return;
      if (label.textContent !== "Explore & contact") label.textContent = "Explore & contact";
      for (let group = label.parentElement; group && group.tagName !== 'FOOTER'; group = group.parentElement) {
        const links = Array.from(group.querySelectorAll('a[href]'));
        if (links.length !== 3) continue;
        const destinations = [["/en/work.html", "Work"], ["/en/work/transformer-and-llms.html", "Notes"], ["/en/contacts.html", "Contact"]];
        links.forEach((link, index) => {
          const [href, text] = destinations[index];
          link.removeAttribute('data-portfolio-credit');
          if (!link.hasAttribute('data-portfolio-footer-link')) link.setAttribute('data-portfolio-footer-link', '');
          if (link.getAttribute('href') !== href) link.setAttribute('href', href);
          if (link.getAttribute('aria-label') !== text) link.setAttribute('aria-label', text);
          if (link.textContent !== text) link.textContent = text;
        });
        break;
      }
    });
    document.querySelectorAll('footer .framer-fit-text').forEach(frame=>{
      const svg=frame.closest('svg');
      if(svg && frame.textContent.trim()==='Huang@' && !svg.hasAttribute('data-portfolio-wordmark'))svg.setAttribute('data-portfolio-wordmark','');
    });
    document.querySelectorAll('img[alt]').forEach(image=>{
      if(/m[oö]bius/i.test(image.alt))image.alt="Huang project image";
    });
    document.querySelectorAll('a[href]').forEach(link=>{
      const href=link.getAttribute('href');
      if(/^https?:\/\/mobius\.framer\.website(?:\/|$)/i.test(href)) {
        const original=new URL(href);link.href=original.pathname+original.search+original.hash;
      } else if(/^mailto:hello@(?:mobius\.(?:com|studio)|wearemobis\.com|world\.com)/i.test(href)) {
        link.href=location.pathname.includes('contacts')?"/en/work.html":"/en/contacts.html";
      } else if(/^tel:(?:00000000|\+?49)/.test(href))link.href="/en/work.html";
    });
    document.querySelectorAll('footer a[href],footer a[data-portfolio-credit]').forEach(link=>{
      const href=link.getAttribute('href');
      const kind=link.dataset.portfolioCredit ||
        (/templatoria\.com/.test(href)?'author':/framer\.link\/drukarov|^https:\/\/(?:www\.)?framer\.com\/?$/.test(href)?'brand':null);
      if(!kind)return;
      link.dataset.portfolioCredit=kind;
      if(href!=="/en/")link.setAttribute('href',"/en/");
      link.removeAttribute('target');
      if(link.getAttribute('aria-label')!=='Huang')link.setAttribute('aria-label','Huang');
      const pairs=Array.from(link.querySelectorAll('div')).filter(element=>element.children.length===2 && Array.from(element.children).every(child=>child.tagName==='DIV' && child.children.length===0));
      const letters=Array.from(kind==='brand'?'HUANG@':'HUANG');
      pairs.forEach((pair,index)=>{
        const display=index<letters.length?'inline-block':'none';
        if(pair.parentElement.style.display!==display)pair.parentElement.style.display=display;
        Array.from(pair.children).forEach(glyph=>{
          const value=letters[index] || '';
          if(glyph.textContent!==value)glyph.textContent=value;
        });
      });
      if(!pairs.length && link.textContent!=='Huang@')link.textContent='Huang@';
    });
    // A few archived animated words have different text identities from the CMS.
    // Clean those leaves without rebuilding their animation or layout wrappers.
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())) {
      if (node.nodeValue.trim().toLowerCase() === 'template handcrafted by' && node.parentElement.closest('footer')) {
        node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), "Design & engineering");
        continue;
      }
      if(!/m[oö]bius|wearemobis/i.test(node.nodeValue) || node.parentElement.closest('script,style,noscript,textarea,pre,code'))continue;
      node.nodeValue=node.nodeValue
        .replace(/hello@(?:mobius\.(?:com|studio)|wearemobis\.com)/gi,"Get in touch")
        .replace(/m[oö]bius(?:®)?/gi,'Huang@');
    }
  }
  function syncPrimaryNavigation() {
    document.querySelectorAll('nav.framer-cSZEg a[href], .framer-juKxq a[href]').forEach(link => {
      const pathname = new URL(link.href, location.href).pathname;
      const label = /(?:^|\/)work(?:\.html)?$/.test(pathname) ? "Work"
        : /(?:^|\/)contacts(?:\.html)?$/.test(pathname) ? "Contact" : null;
      if (!label) return;
      const pairs = Array.from(link.querySelectorAll('div')).filter(element =>
        element.children.length === 2 && Array.from(element.children).every(child => child.tagName === 'DIV' && child.children.length === 0));
      if (pairs.length) {
        const characters = [label];
        pairs.forEach((pair, index) => {
          const display = index < characters.length ? 'inline-block' : 'none';
          if (pair.parentElement.style.display !== display) pair.parentElement.style.display = display;
          Array.from(pair.children).forEach(glyph => {
            const value = characters[index] || '';
            if (glyph.textContent !== value) glyph.textContent = value;
          });
        });
      } else {
        const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
        const nodes = [];
        let node;
        while ((node = walker.nextNode())) {
          if (node.nodeValue.trim() && !node.parentElement.closest('svg,script,style')) nodes.push(node);
        }
        nodes.forEach((node, index) => {
          const value = index === 0 ? label : '';
          if (node.nodeValue !== value) node.nodeValue = value;
        });
      }
      if (link.getAttribute('aria-label') !== label) link.setAttribute('aria-label', label);
      if (link.getAttribute('title') !== label) link.setAttribute('title', label);
    });
  }
  function syncCoreReady() {
    if(!document.body.hasAttribute('data-core-project-page'))return;
    const page=data?.pages[routeKey()];
    const key=document.body.dataset.coreProjectPage==='overview'?'78a9aefc:1':'b89c5f30:1';
    const expected=page?.texts?.[key]?.value?.replace(/\s+/g,'');
    const ready=Boolean(expected && Array.from(document.querySelectorAll('#main h1')).some(heading=>
      visible(heading) && (heading.innerText||heading.textContent).replace(/\s+/g,'')===expected));
    document.body.toggleAttribute('data-core-project-ready',ready);
  }
  function apply() {
    const page=data?.pages[routeKey()]; if(!page) return;
    const counts={}, next=[];
    const displayKeys=new Map(Object.entries(page.texts).filter(([,entry])=>entry.value).map(([key,entry])=>[entry.value.replace(/\s+/g,''),key]));
    document.querySelectorAll(SEL).forEach(el=>{
      if(el.closest('script,style,noscript') || !visible(el)) return;
      let o=originals.get(el);
      if(!o) {
        const text=(el.innerText || el.textContent || '').replace(/\s+/g,' ').trim();
        if(text.length<2 || text.length>2400) return;
        const inner=el.querySelector(SEL);
        if(inner && (inner.innerText || inner.textContent || '').trim().length>=2) return;
        o=captureText(el,text); originals.set(el,o);
      }
      // Published HTML already contains the final copy. Its stable identity
      // survives without sending the template's original wording to visitors.
      const h=hash(o.text);
      let key=el.dataset.cmsTextKey || h+':'+(counts[h]=(counts[h]||0)+1);
      if(!page.texts[key] && !page.texts[h+':1'])key=displayKeys.get(o.text.replace(/\s+/g,'')) || key;
      const e=page.texts[key] || page.texts[h+':1'];
      const label=cardLabel(el,page);
      const summary=projectSummary(el,page);
      if(!e && !label && !summary) return;
      updateText(el,o,label || summary || e.value,!label && !summary && e.value===e.orig,Boolean(label),!label && !summary && e?.segments);
      next.push({el,key,kind:'text',group:section(el)});
    });
    document.querySelectorAll('img,video,source').forEach(el=>{
      let o=mediaOriginals.get(el);
      if(!o) {
        const src=el.getAttribute('src'); if(!src) return;
        const sourceKey=el.getAttribute('data-cms-media-key') || hash(src.split("/en/").pop().split('?')[0]);
        const key=page.mediaAliases?.[sourceKey] || sourceKey;
        o={key,src:page.media[key]?.src || src,srcset:el.getAttribute('data-cms-original-srcset') || el.getAttribute('srcset'),poster:el.getAttribute('poster')};
        mediaOriginals.set(el,o);
      }
      const key=o.key, e=page.media[key]; if(!e) return;
      const changed=e.value!==e.src && e.value!==e.orig;
      const src=changed?e.value:o.src;
      if(el.tagName==='IMG') {
        // A designed gallery poster can open its underlying screenshot. If the
        // CMS replaces that poster, the newly chosen image remains its own original.
        const original=e.lightboxPoster===src ? e.lightboxSrc : null;
        if(original) {
          if(el.getAttribute('data-lightbox-src')!==original)el.setAttribute('data-lightbox-src',original);
        } else if(el.hasAttribute('data-lightbox-src'))el.removeAttribute('data-lightbox-src');
      }
      if(el.tagName==='VIDEO' && e.poster) {
        const poster=changed?e.poster:o.poster;
        if(window.portfolioDeferPoster?.(el,poster)) { /* Loaded when near the viewport. */ }
        else if(el.getAttribute('poster')!==poster && el.dataset.deliveryPoster!==poster) {
          if(poster)el.setAttribute('poster',poster);else el.removeAttribute('poster');
        }
      }
      if(el.getAttribute('src')!==src) {el.setAttribute('src',src); if(el.tagName==='SOURCE') el.parentElement.load?.();}
      if(changed && el.getAttribute('data-delivery-src')!==src.split('?')[0]) el.removeAttribute('srcset'); else if(!changed && o.srcset && el.getAttribute('srcset')!==o.srcset) el.setAttribute('srcset',o.srcset);
      if(visible(el)) next.push({el,key,kind:'media',group:section(el)});
    });
    entries=next.sort((a,b)=>a.el===b.el?0:(a.el.compareDocumentPosition(b.el)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1));
    applyPageCopy(page);
    syncPortfolioBranding();
    syncPrimaryNavigation();
    layoutIntro();
    updatePreviewMotion();
    syncCoreReady();
    document.documentElement.removeAttribute('data-cms-pending');
    sendOutline();
  }
  function sendOutline() {
    if(parent===window) return;
    const groups=[],seen=new Set();
    const outline=entries.filter(e=>{const k=e.kind+e.key;if(seen.has(k))return false;seen.add(k);return true;}).map(e=>{
      let g=groups.indexOf(e.group);if(g<0){g=groups.length;groups.push(e.group);}
      const heading=e.group.querySelector('h1,h2,h3,h4,h5,h6');
      const title=((heading && (originals.get(heading)?.text || heading.textContent)) || e.group.getAttribute('data-framer-name') || "Page content").trim().slice(0,65);
      return {key:e.key,kind:e.kind,section:g,title};
    });
    const payload=JSON.stringify(outline);
    if(payload!==lastOutline){lastOutline=payload;parent.postMessage({type:'cms:outline',route:routeKey(),outline},location.origin);}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(apply,document.body.hasAttribute('data-core-project-page')?40:180);}
  async function refresh(){try{const r=await fetch('/api/content',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();apply();}catch(e){console.warn("Content update unavailable. Reconnecting.");}}
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin || e.source!==parent || parent===window) return;
    if(e.data.type==='cms:update'){data=e.data.data;apply();}
    if(e.data.type==='cms:outline-request'){lastOutline='';apply();}
    if(e.data.type==='cms:locate'){
      const item=entries.find(x=>x.kind===e.data.kind && x.key===e.data.key);
      if(item){item.el.scrollIntoView({behavior:'smooth',block:'center'});item.el.animate([{outline:'3px solid #9678ff',outlineOffset:'5px'},{outline:'3px solid transparent',outlineOffset:'5px'}],{duration:1800});}
    }
  });
  function start(){
    const seed=document.getElementById('cms-page-seed');
    let seeded=false;
    if(seed) {
      try { data={pages:{[routeKey()]:JSON.parse(seed.textContent)}}; apply(); seeded=true; }
      catch(e) { console.warn("Initial page content unavailable."); }
    }
    if(!seeded && !STATIC_MODE)refresh();
    new MutationObserver(()=>{
      // A template hydration commit must be corrected in this microtask, before
      // the browser paints it. Debouncing this previously exposed old copy.
      apply();
    }).observe(document.body,{childList:true,subtree:true,characterData:true});
    new MutationObserver(syncPortfolioBranding).observe(document.body,{subtree:true,attributes:true,attributeFilter:['href','alt']});
    window.addEventListener('resize',apply);
    document.fonts?.ready.then(schedule);
    window.addEventListener('scroll',()=>requestAnimationFrame(updatePreviewMotion),{passive:true});
    if(STATIC_MODE) { setTimeout(schedule,1000);setTimeout(schedule,2500);return; }
    const events=new EventSource('/api/events');
    events.addEventListener('content',refresh);
    events.addEventListener('page-update',event=>{
      const change=JSON.parse(event.data);
      if (/^admin\./.test(change.path)) return;
      if (document.getElementById('cms-page-update')) return;
      const button=document.createElement('button');
      button.id='cms-page-update';
      button.textContent="Page updated · Refresh";
      button.style.cssText='position:fixed;right:20px;bottom:20px;z-index:2147483647;padding:10px 16px;border:1px solid #ddd;border-radius:8px;background:#fff;color:#222;font:13px sans-serif;cursor:pointer;box-shadow:0 2px 12px #0002';
      button.onclick=()=>location.reload();
      document.body.appendChild(button);
    });
    events.onopen=refresh;
    setTimeout(schedule,1000);setTimeout(schedule,2500);
  }
  // This script sits after the page markup. Do not wait for the large template
  // module (and its imports) to finish before applying the already-inline copy.
  if(document.body && document.getElementById('main'))start();
  else if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

/* Removed pages must stay absent when the template hydrates or changes layout. */
(() => {
  function cleanRemovedPages() {
    const legalLink=link=>{const url=new URL(link.href,location.href);return url.origin===location.origin && /\/(?:legal\/|legal-(?:privacy|terms)(?:\.html)?$)/.test(url.pathname);};
    document.querySelectorAll('footer p,footer h4').forEach(label=>{
      if(label.textContent.trim().toLowerCase()!=='legal')return;
      for(let group=label.parentElement;group && group.tagName!=='FOOTER';group=group.parentElement) {
        const links=Array.from(group.querySelectorAll('a[href]'));
        if(!links.some(legalLink))continue;
        if(links.every(link=>legalLink(link)||/\/404(?:\.html)?$/.test(new URL(link.href,location.href).pathname)))group.remove();
        break;
      }
    });
    document.querySelectorAll('a[href]').forEach(link=>{if(legalLink(link))link.remove();});
  }
  function start() {
    cleanRemovedPages();
    new MutationObserver(cleanRemovedPages).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
  }
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();

/* Read each animated link once and keep its alternate frame inside its viewport. */
(() => {
  const style = document.createElement('style');
  style.id = 'portfolio-readability';
  style.textContent = '[data-portfolio-glyph-window]{height:1.15em!important;overflow:hidden!important;overflow:clip!important;clip-path:inset(0 -8px)!important}';
  document.head.append(style);
  let page;
  try { page = JSON.parse(document.getElementById('cms-page-seed')?.textContent || '{}'); } catch { page = {}; }
  const compact = value => value.replace(/\s+/g, '');
  function syncReadability() {
    document.querySelectorAll('nav.framer-cSZEg a[href],.framer-juKxq a[href],footer a[data-portfolio-credit]').forEach(link => {
      const pairs = Array.from(link.querySelectorAll('div')).filter(element =>
        element.children.length === 2 && Array.from(element.children).every(child => child.tagName === 'DIV' && child.children.length === 0));
      // The link has one accessible name; its two animation frames are decorative.
      if (pairs.length && !link.hasAttribute('aria-label')) link.setAttribute('aria-label', pairs.map(pair => pair.firstElementChild.textContent).join(''));
      pairs.forEach(pair => {
        if (!pair.hasAttribute('data-portfolio-glyph-window')) pair.setAttribute('data-portfolio-glyph-window', '');
        if (pair.getAttribute('aria-hidden') !== 'true') pair.setAttribute('aria-hidden', 'true');
      });
    });
    if (!page.galleryCaption) return;
    const expected = compact(page.texts?.['eb055944:1']?.value || '');
    document.querySelectorAll('p').forEach(anchor => {
      if (anchor.dataset.cmsTextKey !== 'eb055944:1' && (!expected || compact(anchor.textContent) !== expected)) return;
      let caption = anchor.nextElementSibling;
      if (!caption?.classList.contains('portfolio-gallery-caption')) {
        caption = document.createElement('p');
        caption.className = 'portfolio-gallery-caption';
        anchor.after(caption);
      }
      if (caption.textContent !== page.galleryCaption) caption.textContent = page.galleryCaption;
    });
  }
  function start() {
    syncReadability();
    new MutationObserver(syncReadability).observe(document.body, {childList:true,subtree:true,characterData:true});
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, {once:true});
})();
