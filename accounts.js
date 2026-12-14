/* The accounts on a Networking card (finder.html, and the beta's page): their names, what to type for each, and the link made
   from a username. The server checks what's typed and keeps only the username (api/_accounts.js), so a card can't hold any
   other address.
     ACCOUNTS.kinds                  discord, instagram, linkedin, spotify, steam, phone: { name, hint, mode }
     ACCOUNTS.icon(kind)             its logo, an <svg> (Phosphor Icons 2.1.1, fill weight, MIT licence: as in icons.js)
     ACCOUNTS.show(kind, value)      → { text, href }      href is null for Discord: it has no page for a username */
(() => {
  const enc = encodeURIComponent, ok = (re, v) => typeof v === 'string' && re.test(v);
  const kinds = {
    discord:  { name:'Discord',  hint:'Username' },
    instagram:{ name:'Instagram',hint:'Link to your profile', mode:'url' },
    linkedin: { name:'LinkedIn', hint:'Link to your profile', mode:'url' },
    spotify:  { name:'Spotify',  hint:'Link to your profile', mode:'url' },
    steam:    { name:'Steam',    hint:'Link to your profile', mode:'url' },
    phone:    { name:'Phone',    hint:'0412 345 678', mode:'tel' }
  };
  const marks = {
    discord:'M247.51,174.39,218,58a16.08,16.08,0,0,0-13-11.88l-36.06-5.92a16.22,16.22,0,0,0-18.26,11.88l-.21.85a4,4,0,0,0,3.27,4.93,155.62,155.62,0,0,1,24.41,5.62,8.2,8.2,0,0,1,5.62,9.7,8,8,0,0,1-10.19,5.64,155.4,155.4,0,0,0-90.8-.1,8.22,8.22,0,0,1-10.28-4.81,8,8,0,0,1,5.08-10.33,156.85,156.85,0,0,1,24.72-5.72,4,4,0,0,0,3.27-4.93l-.21-.85A16.21,16.21,0,0,0,87.08,40.21L51,46.13A16.08,16.08,0,0,0,38,58L8.49,174.39a15.94,15.94,0,0,0,9.06,18.51l67,29.71a16.17,16.17,0,0,0,21.71-9.1l3.49-9.45a4,4,0,0,0-3.27-5.35,158.13,158.13,0,0,1-28.63-6.2,8.2,8.2,0,0,1-5.61-9.67,8,8,0,0,1,10.2-5.66,155.59,155.59,0,0,0,91.12,0,8,8,0,0,1,10.19,5.65,8.19,8.19,0,0,1-5.61,9.68,157.84,157.84,0,0,1-28.62,6.2,4,4,0,0,0-3.27,5.35l3.49,9.45a16.18,16.18,0,0,0,21.71,9.1l67-29.71A15.94,15.94,0,0,0,247.51,174.39ZM92,152a12,12,0,1,1,12-12A12,12,0,0,1,92,152Zm72,0a12,12,0,1,1,12-12A12,12,0,0,1,164,152Z',
    instagram:'M176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24ZM128,176a48,48,0,1,1,48-48A48.05,48.05,0,0,1,128,176Zm60-96a12,12,0,1,1,12-12A12,12,0,0,1,188,80Zm-28,48a32,32,0,1,1-32-32A32,32,0,0,1,160,128Z',
    linkedin:'M216,24H40A16,16,0,0,0,24,40V216a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V40A16,16,0,0,0,216,24ZM96,176a8,8,0,0,1-16,0V112a8,8,0,0,1,16,0ZM88,96a12,12,0,1,1,12-12A12,12,0,0,1,88,96Zm96,80a8,8,0,0,1-16,0V140a20,20,0,0,0-40,0v36a8,8,0,0,1-16,0V112a8,8,0,0,1,15.79-1.78A36,36,0,0,1,184,140Z',
    spotify:'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm31.07,145.74a8,8,0,0,1-10.81,3.33,42.79,42.79,0,0,0-40.52,0,8,8,0,0,1-7.48-14.14,59.33,59.33,0,0,1,55.48,0A8,8,0,0,1,159.07,169.74Zm16-28a8,8,0,0,1-10.82,3.3,77.07,77.07,0,0,0-72.48,0,8,8,0,0,1-7.52-14.12,93,93,0,0,1,87.52,0A8,8,0,0,1,175.06,141.76Zm16-28a8,8,0,0,1-10.83,3.29,110.62,110.62,0,0,0-104.46,0,8,8,0,0,1-7.54-14.12,126.67,126.67,0,0,1,119.54,0A8,8,0,0,1,191.06,113.76Z',
    steam:'M231.92,132.11c-2.09,54-45.83,97.72-99.81,99.81A104.06,104.06,0,0,1,25.6,109.76a4,4,0,0,1,6.77-2.08l43,43a28,28,0,0,0,42.42,34.92l61.1-49.84a36,36,0,1,0-50.71-50.65l-43,52.74L35,87.67a4,4,0,0,1-.76-4.6,104,104,0,0,1,197.7,49ZM121.58,118.55,90.77,156.33A11.83,11.83,0,0,0,88,163.19,12.19,12.19,0,0,0,99.85,176a11.84,11.84,0,0,0,7.78-2.74l0,0,37.78-30.81A36.18,36.18,0,0,1,121.58,118.55ZM175.9,110A20,20,0,1,0,158,127.9,20,20,0,0,0,175.9,110Z',
    phone:'M231.88,175.08A56.26,56.26,0,0,1,176,224C96.6,224,32,159.4,32,80A56.26,56.26,0,0,1,80.92,24.12a16,16,0,0,1,16.62,9.52l21.12,47.15,0,.12A16,16,0,0,1,117.39,96c-.18.27-.37.52-.57.77L96,121.45c7.49,15.22,23.41,31,38.83,38.51l24.34-20.71a8.12,8.12,0,0,1,.75-.56,16,16,0,0,1,15.17-1.4l.13.06,47.11,21.11A16,16,0,0,1,231.88,175.08Z'
  };
  const icon = k => '<svg viewBox="0 0 256 256" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + marks[k] + '"/></svg>';
  const phone = v => v.replace(/^\+61(4\d\d)(\d{3})(\d{3})$/, '0$1 $2 $3').replace(/^\+61(\d)(\d{4})(\d{4})$/, '(0$1) $2 $3');
  const make = {
    discord:  v => ok(/^[a-z0-9_.]{2,32}$/, v) && { text:v, href:null },
    instagram:v => ok(/^(?!\.)(?!.*\.\.)[a-z0-9_.]{1,30}$/, v) && { text:v, href:'https://www.instagram.com/' + enc(v) + '/' },
    linkedin: v => ok(/^[\p{L}\p{N}-]{3,100}$/u, v) && { text:v, href:'https://www.linkedin.com/in/' + enc(v) },
    spotify:  v => ok(/^[A-Za-z0-9._-]{1,64}$/, v) && { text:/^[a-z0-9]{20,}$/.test(v) ? 'Spotify profile' : v, href:'https://open.spotify.com/user/' + enc(v) },      // (newer accounts have a code for a name)
    steam:    v => ok(/^(id|profiles)\/[A-Za-z0-9_-]{2,32}$/, v) && { text:v.startsWith('id/') ? v.slice(3) : 'Steam profile', href:'https://steamcommunity.com/' + v },
    phone:    v => ok(/^\+[1-9]\d{7,14}$/, v) && { text:phone(v), href:'tel:' + v }
  };
  window.ACCOUNTS = { kinds, icon, show:(k, v) => (Object.hasOwn(make, k) && make[k](v)) || null };
})();
