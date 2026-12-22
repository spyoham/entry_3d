// ============================================================
// The helicopters, and the vehicles that have a place of their own.
//
// A helicopter is a car without wheels: W S tilt it forward and back, A D turn it, Space lifts it,
// Shift lets it down; left alone it hovers. It lands on anything flat - a roof, the street (phys.js).
// Its rotor is another instance (the 2nd and 3rd of the spare ones), turned a little more each step.
// ============================================================
// how far each rotor has turned
const NHELI = 2;
let HRA = [0, 0];
// what it met in this step, as a car's knock (m/s)
let evHeli = 0;

// the vehicles with places of their own: two helicopters, then the two-wheelers (site.js says where)
function specInit() {
  let k = 1;
  while (k <= NSPC + SVT.length) { specHome(k); k++; }
}
// the k-th of them where it belongs: the helicopters, the two-wheelers, then aeroplanes, boats, jeeps and racing cars (SVT)
function specHome(ak) {
  let k = ak * 1, c = C_X0 + k, j = k - NHELI;
  if (k <= NHELI) {
    carPlace(c, HPX[k], HPZ[k], -90, T_HELI, CK_FREE, ST_PAINT + 2 + k * 2);
    VY[c] = HPY[k]; IY[c] = HPY[k];
  } else if (k <= NSPC) carPlace(c, BKX[j], BKZ[j], BKW[j], T_BIKE + BKT[j], CK_FREE, ST_PAINT + j * 2);
  else {
    j = k - NSPC;
    carPlace(c, SVX[j], SVZ[j], SVW[j], SVT[j], CK_FREE, ST_PAINT + mod(j * 3 + 1, N_PAINT));
    VAW[c] = 1;
  }
}


// the rotors, once a step: each turns over its helicopter, and leans with it
function helisStep(adt) {
  let k = 1, c = C_X0 + 1, i = 0, a = 0, s = 0;
  while (k <= NHELI) {
    if ((c == plCar || VVY[c] < -0.1) && VHP[c] > 0) HRA[k] = mod(HRA[k] + 1900 * adt, 360);
    i = I_XT0 + 1 + k; a = cosd(HRA[k]); s = sind(HRA[k]);
    if (ITL[c] == 0) { IFX[c] = ICS[c]; IFY[c] = 0; IFZ[c] = ISN[c]; IUX[c] = 0; IUY[c] = 1; IUZ[c] = 0; IRX[c] = 0 - ISN[c]; IRY[c] = 0; IRZ[c] = ICS[c]; }
    IMS[i] = MESH_ROTOR; IST[i] = ST_PAINT + 3; ITL[i] = 1; ISC[i] = 1; IIS[i] = 1;
    IX[i] = IX[c] + IUX[c] * 2.74; IY[i] = IY[c] + IUY[c] * 2.74; IZ[i] = IZ[c] + IUZ[c] * 2.74;
    IUX[i] = IUX[c]; IUY[i] = IUY[c]; IUZ[i] = IUZ[c];
    IFX[i] = IFX[c] * a + IRX[c] * s; IFY[i] = IFY[c] * a + IRY[c] * s; IFZ[i] = IFZ[c] * a + IRZ[c] * s;
    IRX[i] = IRX[c] * a - IFX[c] * s; IRY[i] = IRY[c] * a - IFY[c] * s; IRZ[i] = IRZ[c] * a - IFZ[c] * s;
    c++; k++;
  }
}
