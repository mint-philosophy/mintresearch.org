import type { ParkMachineKind } from './parksMachineArt';

interface FieldBoss {
  name: string;
  kind: Extract<ParkMachineKind, `${string}-boss`>;
  hp: number;
  hint: string;
  opening: string;
}
export const parkBosses: Record<number,FieldBoss> = {
  22: {name:'OVERFIT LOOKOUT',kind:'yosemite-boss',hp:7,
    hint:'Its AI photographs where you were. Let the frame lock, step out, then throw a paper into the open iris.',
    opening:'Iris open! Throw a paper into the lens.'},
  23: {name:'PEAK DEMAND',kind:'yellowstone-boss',hp:8,
    hint:'The AI racks borrow geyser water. Stand on a checked valve to vent the rack, then throw a paper into the open radiator.',
    opening:'Radiator open! Throw a paper through the grille.'},
  24: {name:'THE PROXY PUMP',kind:'kakadu-boss',hp:8,
    hint:'The pump thinks a wet sensor means a full billabong. Stand on the reed gauge, then throw a paper into the exposed impeller.',
    opening:'Impeller exposed! Jam it with a paper.'},
  25: {name:'ECHO CHAMBER',kind:'blue-boss',hp:9,
    hint:'The machine copied the lyrebirds. Hop over low notes, stay under high notes, jump when YOUR NOTE appears, then throw a paper into the tape deck.',
    opening:'Tape deck open! Throw a paper into the slot.'},
};

// The field assignment, the evidence on each trail and the outcome of the park audit.
export const parkCases:Record<number,{dispatch:string;unit:string;instruction:string;advice:string;outcome:string}>={
  22:{
    dispatch:'The wildlife AI filed a black bear as a rubbish bin.',
    unit:'TRAINING LABELS', instruction:'Correct three camera traps',
    advice:'Stand by the camera until it frames you. Step sideways out of the box to photograph the animal behind you.',
    outcome:'Training set corrected. The bear is back in the wildlife census.',
  },
  23:{
    dispatch:'The lab’s AI booked every geyser for server cooling.',
    unit:'STEAM SAMPLES',instruction:'Check three AI cooling forecasts',
    advice:'White steam lifts you to the gauge. A striped dial means wait. Take a reading when the dial shows an upward arrow.',
    outcome:'Cooling permit denied. Old Faithful gets to keep its steam.',
  },
  24:{
    dispatch:'The water AI scores its gauge. The billabong is drying up.',
    unit:'WATER READINGS',instruction:'Test three gauges against the wetland',
    advice:'On each pier, touch the reed float on the left. Carry the real reading to the gauge on the right.',
    outcome:'The water report now follows the wetland. The jabiru gets its shallows back.',
  },
  25:{
    dispatch:'An AI voice clone counts its own echoes as wild lyrebirds.',
    unit:'LIVE CALLS',instruction:'Verify three live singers',
    advice:'Square waves are a recording. Watch the three round notes from a real bird, then jump in the quiet gap.',
    outcome:'Three live singers logged. The voice model has stopped counting itself.',
  },
};

export const mistakenLabels = ['paper plane','rubbish bin','coat rack'];
export const fieldReports:Record<number,readonly string[]>={
  22:['Peregrine confirmed. The paper plane label is crossed out.',
      'Black bear confirmed. The bin just climbed a tree.',
      'Mule deer confirmed. The coat rack has ears.'],
  23:['Upper Basin measured. The cooling forecast missed that steam pulse.',
      'Prismatic gauge logged. The server budget counted the same steam twice.',
      'Old Faithful logged. A forecast is no guarantee of spare cooling.'],
  24:['Paperbark reading logged. The green dial was painted on.',
      'Lotus Lagoon measured. The pump had been topping up its own gauge.',
      'Jabiru Hide logged. The reeds show where the water really is.'],
  25:['Echo Point singer verified. The recorder copied the last note.',
      'Jamison Valley singer verified. That second duet came from one speaker.',
      'Giant Stairway singer verified. The census is back to three birds.'],
};

export function geyserPhase(time:number, index:number):number {
  return ((time+index*720)%3300)/3300;
}
