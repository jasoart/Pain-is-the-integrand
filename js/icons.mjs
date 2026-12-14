const paths={
 flame:'M12 22a8 8 0 0 1-6-13c0 3 2 4 2 4 4-4 4-8 3-11 5 2 9 8 9 12a8 8 0 0 1-8 8ZM9 19q0-2 3-5 3 3 3 5a3 3 0 0 1-6 0Z',
 bubble:'M4 3h16q2 0 2 2v12q0 2-2 2H9l-6 3V5q0-2 1-2ZM7 8h10M7 13h6',
 copy:'M9 9h12v12H9ZM5 15H3V3h12v2',
 calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-3v6m8-6v6M3 11h18m-13 5 2.5 2.5L16 14',
 print:'M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6Zm11-2h1',
 abc:'M3 18 8 5l5 13M5 14h6m10-4v8m0-4a3.5 4 0 1 1-7 0 3.5 4 0 1 1 7 0',

 pen:'M4 20l4.5-1L20 7.5a2 2 0 0 0 0-3L19.5 4a2 2 0 0 0-3 0L5 15.5ZM14.5 6l3.5 3.5M13 20h8',
 books:'M4 4v16M8 4v16M12 6v14M16 4l5 15M4 8h4M4 17h4',
 book:'M12 6C9 4 5.5 4 2 4.5v14Q8 18 12 20q5-2.5 10-1.5v-14Q16 4 12 6v14',
 redo:'M3 10a9 9 0 1 1 1 6M3 4v6h6M12 7v5l3 2',
 notebook:'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-4 5h4M2 12h4M2 16h4m4-8h6m-6 4h4',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.1-1 1.7m0 3.5h.01',
 settings:'m10 2-.6 2.4-2 .9L5 4.5 2.5 8l1.7 1.9L4 12l-1.6 1.8 2 4.1 2.6-.4L9 19l.6 2.5h4.8L15 19l2-1.5 2.6.4 2-4.1L20 12l-.2-2.1L21.5 8 19 4.5l-2.4.8-2-.9L14 2Zm5.4 9.9a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0Z',
 bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 4-3h3m-3-3 3 3-3 3',
 arrow:'M5 12h14m-6-6 6 6-6 6',prev:'m14 6-6 6 6 6',next:'m10 6 6 6-6 6',
 lamp:'M9 17h6c0-4 4-4 4-9A7 7 0 0 0 5 8c0 5 4 5 4 9Zm1 4h4M9 8q0-2 2-2',
 clock:'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 9v4l3 2M10 1h4m5 5 1.4-1.4',
 check:'m4 12 5 5L20 6',close:'m6 6 12 12M6 18 18 6',plus:'M4 12h16M12 4v16',
 checkring:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7',
 send:'M21 3 3 10l8 3 3 8 7-18Zm0 0L11 13',
 cloud:'M6 18a5 5 0 0 1-.8-10A7 7 0 0 1 18.7 9a4.5 4.5 0 0 1 0 9M9 16l2.5 2.5L16 14',
 sparkle:'M10 3q0 9 8 10-8 0-8 9 0-9-8-9 8-1 8-10ZM19 2v6m-3-3h6',
 chart:'M5 19v-5m7 5V9m7 10V4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
 download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
 target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-1 0h-4v4h4V3Z',
};
export function icon(id,size=19){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[id]+'"/></svg>';
}
