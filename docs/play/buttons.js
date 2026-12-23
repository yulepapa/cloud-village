'use strict';
// Round controls share a 32-unit drawing grid. Keep inline glyphs in core.js
// separate: a row disclosure is not a page turn or a screen exit.
const roundIcon=(()=>{
 const mint="#00685E",sea="#47D9B5",violet="#5E399C",lilac="#BE99FF",gold="#AC5B08",blue="#214F94",cyan="#65C4FB",rose="#A63956";
 const path=(d,f='none',s='none',w=2.25)=>'<path d="'+d+'" stroke="'+s+'" fill="'+f+'" stroke-width="'+w+'"/>'
 const dot=(x,y,r,f,s='none',w=2.25)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
 const mirror=s=>'<g transform="translate(32 0) scale(-1 1)">'+s+'</g>'
 const stroke=(d,s,w)=>path(d,'none',s,w)
 const glint=(d)=>stroke(d,'#fff',1.35)
 const back=path('M13.55 4.8Q16.5 2.7 16.5 6.4V11.25H26Q29.2 11.25 29.2 14.4V17.6Q29.2 20.75 26 20.75H16.5V25.6Q16.5 29.3 13.55 27.2L3.2 18.2Q.8 16 3.2 13.8Z',sea,mint)+glint('M6.65 14.1 13 8.7M19 14h6.5')
 const chevron=path('M17.4 4.6Q19.8 2.3 22 4.6L23.2 6Q25 8.1 22.9 10.25L17.05 16L22.9 21.75Q25 23.9 23.2 26L22 27.4Q19.8 29.7 17.4 27.4L8.4 18.3Q6.1 16 8.4 13.7Z',lilac,violet,2.45)+glint('M11.2 15 19.45 6.9')
 const reverse=path('M10.9 11.6C19.7 3.95 29.2 10.1 29.2 19.3 29.2 24.5 25.65 28.6 20.25 29Q17.2 29 17.2 26.4Q17.2 24.6 19.7 23.9C26.2 21.7 22.8 10.2 14.9 15.8L18 18.8Q19.8 20.8 16.8 21.15L5.75 21.3Q3.2 21.3 3.2 18.7L3.35 7.6Q3.5 4.7 5.6 6.45Z','#FFBC46',gold,2.1)+glint('M6.2 12V17.6M15 12.35Q18.5 10.55 21.1 11.8')
 const slider=path('M4.8 6.9H19V3.6Q19 1.4 20.9 2.65L28.6 8.35Q30.3 9.75 28.55 11.05L20.9 16.3Q19 17.3 19 15V12.5H4.8C1.1 12.5 1.1 6.9 4.8 6.9Z',sea,mint,1.95);
 const effects=path('M4.5 11H9L14.9 5.8Q17.6 3.7 17.6 7V25Q17.6 28.3 14.9 26.2L9 21H4.5Q2.35 21 2.35 18.85V13.15Q2.35 11 4.5 11Z',cyan,blue)+stroke('M22 11Q26.15 16 22 21M26.15 6.55Q34.1 16 26.15 25.45',blue,2.6)+glint('M5.4 14V17.8')
 const gear=path('M13 2.5H19L19.85 6 22.5 7.55 26 6.6 29 11.75 26.3 14.4V17.6L29 20.25 26 25.4 22.5 24.45 19.85 26 19 29.5H13L12.15 26 9.5 24.45 6 25.4 3 20.25 5.7 17.6V14.4L3 11.75 6 6.6 9.5 7.55 12.15 6Z','#9AC9F3','#345482',2.1)+dot(16,16,4.8,'#FFF7E3','#345482',2.2)
 const pencil=path('M4 28 6.2 19.3 21.6 3.95Q24.2 1.4 27.9 5.1Q31 8.2 28.6 10.65L13.2 26.15Z','#FFCA59','#8A4C1A',2.05)+path('M4 28 6.2 19.3 13.2 26.15Z','#FFE6BE','#8A4C1A',1.85)+path('M18.5 7 21.55 3.95Q24.2 1.4 27.9 5.1Q31 8.2 28.6 10.65L25.7 13.55Z','#FF8797','#953F53',2.05)+stroke('M9 20 19 10','#fff',1.5)+path('M3.8 28.2 5.1 24 8 27Z','#723F26','#723F26',1)
 const thick=(d,c,i)=>stroke(d,c,8.3)+stroke(d,i,4.15)
 const mark=stroke('M4 4 28 28','#fff7e3',6)+stroke('M4 4 28 28',rose,3)
 const tree=path('M13.4 23h5.2v6.1h-5.2z','#E5984A','#874724',1.65)+
  path('M16 4 8.3 13.1Q7 14.8 9.1 14.8H11L5.8 20Q4.7 21.5 7 21.5H9L4.7 25.6Q3.7 27.1 6.4 27.1H25.6Q28.3 27.1 27.3 25.6L23 21.5H25Q27.3 21.5 26.2 20L21 14.8H22.9Q25 14.8 23.7 13.1Z','#3ADB9A','#086955',1.95)+
  path('M16 1.1 17.6 4.4 21.1 4.9 18.5 7.5 19.1 11 16 9.3 12.9 11 13.5 7.5 10.9 4.9 14.4 4.4Z','#FFDA49','#AF5C0C',1.45)+
  stroke('M10.4 16.2Q14.2 19.2 21.5 16.2','#FFF4B1',1.65)+
  dot(14,17.4,1.8,'#FF5969','#AC233F',1)+dot(20,22.3,1.7,'#FFDE64','#9E560E',1)+glint('M10.8 23.6 12.2 22.2')
 const symbols={
  back,forward:mirror(back),left:chevron,right:mirror(chevron),
  sun:dot(16,16,6.85,'#FFC843',gold,2.45)+stroke('M16 2V4.55M16 27.45V30M2 16H4.55M27.45 16H30M6 6 7.9 7.9M24.1 24.1 26 26M26 6 24.1 7.9M7.9 24.1 6 26',gold,2.7)+glint('M12.45 14.5Q13.35 12.5 15.45 12.05'),
  moon:path('M12.1 4A13 13 0 1 0 27 21 13.75 13.75 0 0 1 12.1 4Z','#8873E7','#4D3F9E',2.1)+path('M22.5 2.1Q23.3 7.7 28.5 8.15Q23.5 9 22.5 14.15Q21.4 9 16.5 8.15Q21.6 7.4 22.5 2.1Z','#FFCF40','#B56807',1.5)+dot(28,15.9,1.35,'#CB770E')+glint('M6.8 13.2Q6 16 6.8 18'),
  effects,effectsOff:effects+mark,undo:reverse,
  swap:slider+'<g transform="rotate(180 16 16)">'+slider.replace(sea,lilac).replace(mint,violet)+'</g>',
  tree,
  gear,pencil,close:thick('M7.6 7.6 24.4 24.4M7.6 24.4 24.4 7.6',rose,'#FF8D98')
 }
 return name=>'<svg aria-hidden="true" class="roundIcon '+name+'" viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">'+symbols[name]+'</svg>'
})();
