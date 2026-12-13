import type { VillaRoomId } from '@wbr/core';
import { Art } from './art';
import { SceneIcon } from './scene-icons';

// The cutaway and the full-size room use the same small set of furnishings.
// These are parts of the house, independent of which objects the player owns.
export function Roof() {
  return <svg className="villa-roof" viewBox="0 0 360 70" aria-hidden="true">
    <path fill="#fffdf7" d="M-6 18q8-15 20-8 16-7 21 10 13-2 16 9H-6zm366 0q-10-7-16 4-15-6-21 10h37z"/>
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M114 10q4-1 6 3 1-5 6-6m-28 9q3-1 5 2 2-4 4-4" stroke="#699fc1" strokeWidth="2" fill="none"/>
      <path fill="#e9a372" stroke="#b1664e" strokeWidth="2" d="M272 9h29v33h-29z"/>
      <path stroke="#ffcd91" strokeWidth="4" d="M274 18h10m5 7h10"/>
      <rect x="268" y="5" width="37" height="9" rx="3" fill="#ffdb9c" stroke="#bd6f4f" strokeWidth="2"/>
      <path d="M10 59l42-37q5-4 11-4h234q6 0 11 4l42 37v10H10z" fill="#af5d4b" />
      <path d="M7 56L52 21q5-4 12-4h232q7 0 12 4l45 35Z" fill="#ff9585" stroke="#cb6056" strokeWidth="2"/>
      {[0,1].map(row => <g key={row} fill={row ? '#f6786d' : '#ff9280'} stroke="#d86054" strokeWidth="1.6">
        {Array.from({length: row ? 14 : 12}, (_,i) => {
          const x = (row ? 5 : 30) + 25 * i;
          const tilt = (168 - x) * .12;
          return <path key={i} d={`M${x+tilt} ${row ? 38 : 19}l${-tilt} 17c0 12 25 12 25 0l${tilt-3} -17`}/>;
        })}
      </g>)}
      <path stroke="#ffb4a0" strokeWidth="5" d="M57 19h246"/>
      <path d="M141 61L180 26 219 61" stroke="#b25844" strokeWidth="9" fill="#b25844"/>
      <path d="M143 61V34l37-27 37 27v27z" fill="#ffe5a9" stroke="#b5674b" strokeWidth="2"/>
      <path d="M136 37l44-32 44 32" stroke="#b7554c" strokeWidth="10" fill="none"/>
      <path d="M136 35l44-32 44 32" stroke="#ff9281" strokeWidth="7" fill="none"/>
      <circle cx="180" cy="38" r="17" fill="#91d4ef" stroke="#dfa468" strokeWidth="3"/>
      <path d="M165 46q12 1 26-20 10 14-1 21-13 11-25-1" fill="#c5ecf7"/>
      <circle cx="180" cy="38" r="15" fill="none" stroke="#fffdf2" strokeWidth="3"/>
      <path stroke="#fffdf2" strokeWidth="3" d="M166 38h28m-14-14v28"/>
    </g>
  </svg>;
}

function Plant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0-10q-15-5-12-15 11-1 12 11-6-15 2-19 8 8 0 20 2-12 13-11 0 12-15 14" fill="#579b61"/>
    <path d="M1-9q-14 1-17-9 10-3 17 9 4-12 15-9-1 8-15 9" fill="#91c461"/>
    <path d="M-10-12h20L7-1Q7 1 4 1h-8q-3 0-3-2z" fill="#da8055"/>
    <rect x="-11" y="-14" width="22" height="5" rx="2" fill="#ffa36c"/>
  </g>;
}

function Flower({ x, y, color = '#fffdf2' }: { x: number; y: number; color?: string }) {
  return <g transform={`translate(${x} ${y})`}>
    {[0,72,144,216,288].map(a => <circle key={a} transform={`rotate(${a})`} cy="-4" r="3.6" fill={color}/>)}
    <circle r="3" fill="#ffbc45"/>
  </g>;
}

export function Lawn() {
  return <svg className="villa-lawn" viewBox="0 0 360 29" aria-hidden="true">
    <path d="M0 4h360v25H0z" fill="#b9df85"/>
    <path d="M9 7H351" strokeWidth="9" strokeLinecap="round" stroke="#b17b4b"/>
    <rect x="140" y="6" width="80" height="7" rx="3" fill="#ebc598"/>
    <rect x="134" y="12" width="92" height="7" rx="3" fill="#fff0c9"/>
    {[0,1].map(side => <g key={side} transform={side ? 'translate(360) scale(-1 1)' : ''}>
      <path d="M0 23V-8Q14-16 23 1q13-10 21 2 15-4 21 11h21v10z" fill="#78b872"/>
      <path d="M0 23q8-21 25-12 7-9 19 1 17-6 24 10" fill="#94cf75"/>
      <Flower x={15} y={6}/><Flower x={36} y={14} color="#ff9291"/>
      <path d="M85 14l4 5 2-8m22 8 4 4 4-7" fill="none" stroke="#7db561" strokeWidth="3" strokeLinecap="round"/>
    </g>)}
  </svg>;
}

function WindowPane({ x }: { x: number }) {
  return <g transform={`translate(${x} 0)`}>
    <path d="M-20 48V23a20 20 0 1 1 40 0v25z" fill="#8ed2f2" stroke="#e8b97e" strokeWidth="6"/>
    <path d="M-18 25q7-12 14-6 7-10 14-3 7-3 8 9z" fill="#fff"/>
    <path d="M-20 48V32q16 0 22 7 10-11 18-10v19z" fill="#92c980"/>
    <path d="M-20 48V23a20 20 0 1 1 40 0v25zM0 3v45M-20 26h40" fill="none" stroke="#fffdf4" strokeWidth="4"/>
    <rect x="-25" y="47" width="50" height="5" rx="2" fill="#bf8358"/>
  </g>;
}

function Lamps() {
  return <g>
    {[[-23,14],[0,27],[23,14]].map(([x,y]) => <g key={x} transform={`translate(${x} ${y})`}>
      <path d="M0-28V1" stroke="#936345" strokeWidth="2"/>
      <circle cy="10" r="15" fill="#fff6b4" opacity=".4"/>
      <circle cy="11" r="6" fill="#fffbea"/>
      <path d="M-11 10Q-9-3 0-3T11 10Z" fill="#ffad47" stroke="#cc7f4b" strokeWidth="1.7"/>
      <path d="M-4 1l-2 4" stroke="#ffef99" strokeWidth="3"/>
    </g>)}
  </g>;
}

function Furniture({ id }: { id: VillaRoomId }) {
  switch (id) {
    case 'library': return <>
      <rect x="-29" y="6" width="58" height="46" rx="4" fill="#b97851" stroke="#da9c61" strokeWidth="4"/>
      {[-23,-15,-7,1,9,17].map((x,i) => <g key={i}>
        <rect x={x} y={12+i%3*2} width="7" height={16-i%3*2} rx="1" fill={['#8adaae','#f07864','#ffce6f'][i%3]}/>
        <rect x={x+1} y={19} width="5" height="2" fill="#fff4d8"/>
      </g>)}
      <path stroke="#fbc483" strokeWidth="4" d="M-28 29h56"/>
      <path d="M-21 34v16m7-16v16m5-14 4 14" stroke="#a3d7e4" strokeWidth="5"/>
      <rect x="3" y="38" width="21" height="12" rx="2" fill="#ffcf86"/>
      <path d="M9 42h9" stroke="#fff" strokeWidth="3"/>
    </>;
    case 'wishes': return <>
      <path d="M-28 26L-3 8q3-2 6 0l25 18v21h-56z" fill="#f09887" stroke="#cc7265" strokeWidth="2"/>
      <rect x="-21" y="15" width="42" height="26" rx="2" fill="#fffdf0"/>
      <path d="M-28 26L0 40l28-14v20q0 4-4 4h-48q-4 0-4-4z" fill="#ffc5ac" stroke="#d48068" strokeWidth="2"/>
      <path d="M-25 47l20-11m30 11L5 36" stroke="#e59a7b" strokeWidth="2"/>
      <path d="M0 27C-17 18-6 10 0 16c6-6 17 2 0 11" fill="#f26680"/>
    </>;
    case 'garden': return <>
      <path d="M-1 40l-15-20M0 40V12m2 27 14-16" stroke="#5c9f5e" strokeWidth="3"/>
      <Plant x={0} y={51} scale={1.4}/>
      <Flower x={-16} y={19} color="#ff8581"/><Flower x={0} y={12}/><Flower x={16} y={21} color="#ffabbb"/>
    </>;
    case 'season': return <>
      <WindowPane x={0}/>
      <path d="M-45 4Q0 28 45 4" fill="none" stroke="#a26349" strokeWidth="2"/>
      {['#f67377','#63c7c2','#ffb62e','#fb829a','#8bc85d'].map((color,i) =>
        <path key={color} transform={`translate(${(i-2)*16} ${16-(i-2)**2*1.5}) rotate(${(2-i)*10})`} d="M-7 0H7L0 15z" fill={color}/>)}
    </>;
    case 'ceremony': return <>
      <path d="M-30 49V4h60v45" fill="#ffdc91" stroke="#b77b50" strokeWidth="3"/>
      <path d="M-29 5h25q-3 22-17 24l6 20h-14zm58 0H4q3 22 17 24l-6 20h14z" fill="#db7676"/>
      <path d="M-29 28h10m38 0h10" stroke="#ffec99" strokeWidth="4"/>
      <path d="M-34 4H34M-35 49H35" stroke="#a96e4d" strokeWidth="5"/>
      <path d="M0 16l3 7 8 2-8 3-3 8-3-8-8-3 8-2z" fill="#fffbee"/>
    </>;
    case 'prayer': return <>
      <path d="M-42 0Q0 23 42 0M-23 8v18M0 11v25M23 8v18" fill="none" stroke="#ae7e6e" strokeWidth="2"/>
      {[[-23,26],[0,36],[23,26]].map(([x,y]) => <path key={x} transform={`translate(${x} ${y})`} d="M0-11l4 7 8 1-6 6 1 8-7-4-7 4 1-8-6-6 8-1z" fill="#ffcf55" stroke="#e09a44" strokeWidth="1.7"/>)}
    </>;
    case 'collection': return <>
      {[[0,28,'#72bfb6'],[-4,8,'#ec8a69']].map(([x,y,c]) => <g key={y} transform={`translate(${x} ${y})`}>
        <rect x="-23" width="46" height="21" rx="4" fill={String(c)} stroke="#a8694a" strokeWidth="2"/>
        <path d="M-22 8h44" stroke="#955c41" strokeWidth="1.7"/>
        <path d="M-15 1v19M15 1v19" stroke="#fff0be" strokeWidth="4"/>
        <rect x="-4" y="6" width="8" height="6" rx="2" fill="#ffdd79"/>
      </g>)}
    </>;
    case 'water': return <>
      <WindowPane x={0}/>
      <path d="M-31 36Q-11 26 3 34T31 35V48H-31Z" fill="#52b8ce"/>
      <path d="M-32 44q8-5 16 0t16 0 16 0 16 0" stroke="#d9fffb" strokeWidth="3" fill="none"/>
    </>;
    case 'light': return <Lamps/>;
    case 'foyer': return <>
      <path d="M-20 51V23a20 20 0 1 1 40 0v28Z" fill="#6bbdaf" stroke="#b57551" strokeWidth="4"/>
      <path d="M-14 51V26h28v25M0 27v24" fill="none" stroke="#459988" strokeWidth="2"/>
      <path d="M-12 20a12 12 0 0 1 24 0z" fill="#c3eff9" stroke="#fff3d9" strokeWidth="3"/>
      <circle cx="12" cy="35" r="3.3" fill="#ffdb68" stroke="#ac7344" strokeWidth="1.6"/>
    </>;
    case 'gallery': return <>
      <rect x="-24" y="4" width="48" height="29" rx="2" fill="#8ad6ee" stroke="#b67448" strokeWidth="4"/>
      <circle cx="11" cy="13" r="5" fill="#fff3aa"/>
      <path fill="#63b084" d="M-21 28L-8 13 2 23 10 17 21 28Z"/>
      <path fill="#99ce77" d="M-21 29Q-14 18 2 24T21 22V30H-21Z"/>
      <rect x="-21" y="35" width="42" height="14" rx="5" fill="#eb886f"/>
      <path d="M-18 43h36" stroke="#ffb693" strokeWidth="5"/>
      <path d="M-26 41v8h52v-8" stroke="#cd705e" strokeWidth="6" fill="none"/>
    </>;
    case 'tea': return <>
      <WindowPane x={0}/>
      <path d="M-18 44V35h36v9z" fill="#51bcd3"/>
      <path d="M-19 42v10m38-10v10M-27 41h54" stroke="#a26b44" strokeWidth="5"/>
      <path d="M-10 28q-12-3-9 4 1 5 8 3M6 34q6 0 9-7" stroke="#e38761" strokeWidth="4" fill="none"/>
      <ellipse cx="-3" cy="32" rx="12" ry="8" fill="#ff9f77"/>
      <path d="M-10 24H4m-7-4v4" stroke="#c76c50" strokeWidth="3"/>
      <path d="M15 33h11q-1 7-5 7t-6-7" fill="#fffceb"/>
    </>;
  }
}

export function RoomDrawing({ id, wide = false }: { id: VillaRoomId; wide?: boolean }) {
  return <svg className="villa-drawing" viewBox={wide ? '-150 0 300 56' : '-50 0 100 56'}
    strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {wide && <>
      <WindowPane x={-91}/><WindowPane x={91}/>
      <Plant x={-132} y={51} scale={1.1}/><Plant x={132} y={51} scale={.8}/>
      <path d="M-150 52H150" stroke="#d1955b" strokeWidth="8"/>
      <path d="M-150 50H150" stroke="#ffdaa3" strokeWidth="4"/>
    </>}
    <Furniture id={id}/>
    {['library', 'gallery', 'foyer', 'wishes'].includes(id) && <Plant x={-38} y={51} scale={.61}/>}
    {id === 'garden' && <><Plant x={-34} y={51} scale={.82}/><Plant x={34} y={51} scale={.66}/></>}
  </svg>;
}

export function RoomFloor() {
  return <svg className="villa-floor" viewBox="0 0 320 50" aria-hidden="true">
    <path fill="#f5c793" d="M0 0h320v50H0z"/>
    <path stroke="#daa16e" strokeWidth="1.6" d="M0 18h320M0 42h320M28 0l-8 18m51 0-8 24M276 0l8 18m-40 0 8 24M15 42l-5 8"/>
    <ellipse cx="160" cy="29" rx="72" ry="16" fill="#62bdb0"/>
    <ellipse cx="160" cy="26" rx="72" ry="16" fill="#88d9c4"/>
    <ellipse cx="160" cy="26" rx="65" ry="12" fill="none" stroke="#efffdf" strokeWidth="2" strokeDasharray="5 4"/>
    <Plant x={31} y={31} scale={1.05}/>
    <g strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="159" cy="27" rx="34" ry="5" fill="#53a699"/>
      <path d="M138 23C143-6 188-5 189 18Q190 28 178 28H142Z" fill="#f6ae59" stroke="#ba7247" strokeWidth="2"/>
      <path d="M161 4l1 6m8-6-1 6m10-3-3 6" stroke="#d27e42" strokeWidth="4"/>
      <path d="M185 17q2 10-22 7" stroke="#ffdb9d" strokeWidth="8" fill="none"/>
      <path d="M127 15l2-12 9 6 9-1 9-6 1 13q5 14-14 14t-16-14" fill="#fff0cb" stroke="#ba7247" strokeWidth="2"/>
      <path d="M132 18q3 3 6 0m9 0q3 3 6 0m-12 4h2" fill="none" stroke="#744028" strokeWidth="1.9"/>
    </g>
  </svg>;
}

// Use the collection artwork's alpha channel, including the shared medal rim.
// Keep the question mark outside the filter so it stays legible over cutouts.
export function CoveredExhibit({ id }: { id: string }) {
  const question = 'M4 9a7 7 0 1 1 11 5q-4 2-4 5M11 26v.2';
  return <span className="villa-cover" aria-hidden="true">
    <span className="collectible-cutout">
      {id === 'badge' ? <Art kind="badge" small /> : <SceneIcon id={id} />}
    </span>
    <svg className="villa-question" viewBox="0 0 22 30" fill="none" strokeLinecap="round">
      <path d={question} stroke="#767d80" strokeWidth="7"/>
      <path d={question} stroke="#fffefa" strokeWidth="4"/>
    </svg>
  </span>;
}
