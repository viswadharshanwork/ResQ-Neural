import {createRoot} from 'react-dom/client'
import './style.css'
import {Shell} from './shell'
import {Layers,Plus,Play,RotateCcw,ChevronDown,RadioTower} from 'lucide-react'
createRoot(document.getElementById('root')!).render(<Shell page={0} go={()=>{}} time="08:30:00" active={1} free={5} status="Engine ready"><main><section className="map"><div className="top"><button><RadioTower/>Road traffic accident<ChevronDown/></button><button><Layers/> Layers</button></div></section><aside><h2>Mission control<button><Plus/> Incident</button></h2></aside></main><footer><button className="primary"><Play/>Run scenario</button><button><RotateCcw/></button><input type="range" defaultValue={0}/><code>00:00</code></footer></Shell>)
