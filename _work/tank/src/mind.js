// ============================================================
// Whom the crews see, how a shell flies. (What the computer's crews do with it: src/wits.js)
// ============================================================
// how well tank a knows of tank b (a * 16 - 16 + b; from 1 on it sees it); how long ago the other side saw tank b last (s); whose turn it is to look; how good the player's enemies are (1; less: worse)
let SEE = [], SPT = [], seA = 1, seB = 0, gmK = 1;
// of every tank: whom it aims at, since when (s), how wrong it lays (degrees: how much at most, now to the side, up), how high it aims (m), seconds until it looks for another, until it goes on although it sees somebody,
// it has stood there, it backs out, it is stuck; which way it turns then; to which side it slants its front; where it is driving to, how far it still is
let AIT = [], AIU = [], AIA = [], AIE = [], AIF = [], AIP = [], AIC = [], AIW = [], AIH = [], AIR = [], AIK = [], AIS = [], AIN = [], AIX = [], AIZ = [], AIL = [];
let NU = 0;
function mindsClear() { SEE = []; SPT = []; AIT = []; AIU = []; AIA = []; AIE = []; AIF = []; AIP = []; AIC = []; AIW = []; AIH = []; AIR = []; AIK = []; AIS = []; AIN = []; AIX = []; AIZ = []; AIL = []; while (SEE.length < 256) SEE.push(0); while (SPT.length < 16) { SPT.push(99); AIT.push(0); AIU.push(0); AIA.push(0); AIE.push(0); AIF.push(0); AIP.push(1.4); AIC.push(0); AIW.push(0); AIH.push(0); AIR.push(0); AIK.push(0); AIS.push(1); AIN.push(1); AIX.push(0); AIZ.push(0); AIL.push(0); } }
function mindNew(ac) { let i = 0, c = ac * 1; AIT[c] = 0; AIC[c] = rand(0, 10) / 20; AIW[c] = 0; AIH[c] = 0; AIR[c] = 0; AIK[c] = 0; AIN[c] = 1 - 2 * rand(0, 1); SPT[c] = 99; while (i < 16) { i++; SEE[c * 16 - 16 + i] = 0; SEE[i * 16 - 16 + c] = 0; } }
// ---- e to the ax; how far a shell has fallen (m) and how long it has flown (s) at ad m: it slows by the square of its speed
function ex(ax) { let t = ax / 16, y = 1 + t * (1 + t / 2 * (1 + t / 3 * (1 + t / 4))); y = y * y; y = y * y; y = y * y; return y * y; }
function dropOf(ai, ad) { let z = 2 * SHL[ai * SHN + 11] * ad, q = ad / SHL[ai * SHN + 4]; return 4.905 * q * q * (1 + z / 3 * (1 + z / 4 * (1 + z / 5 * (1 + z / 6)))); }
function timeOf(ai, ad) { let z = SHL[ai * SHN + 11] * ad; return ad / SHL[ai * SHN + 4] * (1 + z / 2 * (1 + z / 3 * (1 + z / 4))); }
// how much higher than straight at it the gun has to point (degrees)
function rise(ai, ad) { let y = dropOf(ai, ad); return atand(y / (ad + 0.01)); }
function shellOf(ac) { let k = TNK[ac] * SPN; return TKS[k - SPN + 26] + UCH[ac] - 1; }
// ---- who sees whom: a few pairs in every picture, everybody about five times a second
function seeStep(adt) {
  let n = 0, i = 1, x = 0, z = 0, d = 0, q = 0, b = 0, e = 0, j = 0, r = 0;
  while (i <= NU) { SPT[i] += adt; i++; }
  i = 0;
  while (n < 5 && i < 200) {
    i++; seB++; if (seB > NU) { seB = 1; seA++; if (seA > NU) seA = 1; }
    if (UTM[seA] != UTM[seB]) {
      n++; j = seA * 16 - 16 + seB;
      if (UAL[seA] == 0 || UAL[seB] == 0) SEE[j] = 0;
      else {
        x = TPX[seB] - TPX[seA]; z = TPZ[seB] - TPZ[seA]; d = Math.sqrt(x * x + z * z); r = 0; b = seA * 9 - 9; e = seB * 9 - 9;
        if (d < 1700) {
          // (who has just fired gives himself away)
          q = 5; if (URL[seB] > TKS[TNK[seB] * SPN - SPN + 12] - 2.5) q = 18; if (d < 60) q = 30;
          svF = 1; if (TKS[TNK[seA] * SPN - SPN + 43] == 1) svF = 0.22;
          sees(TPX[seA] + TRO[b + 4] * 2.8, TPY[seA] + TRO[b + 5] * 2.8, TPZ[seA] + TRO[b + 6] * 2.8, TPX[seB] + TRO[e + 4] * 2, TPY[seB] + 2, TPZ[seB] + TRO[e + 6] * 2, q); r = svR; svF = 1; if (r > 0 && SKT.length > 0 && TKS[TNK[seA] * SPN - SPN + 43] == 0) { if (hidden(TPX[seA], TPZ[seA], TPX[seB], TPZ[seB]) == 1) r = 0; }
        }
        if (r == 0) { SEE[j] -= 0.09; if (SEE[j] < 0) SEE[j] = 0; }
        else {
          // how soon it is noticed: by how far it is, whether it moves or fires, where the turret looks, whether the others have seen it
          r = 1 / (0.35 + d * d / 230000); if (Math.abs(UVL[seB]) > 2) r = r * 1.8; if (q > 5) r = r * 3; if (Math.abs(wrap(ang(x, z) - UHD[seA] - TTU[seA])) > 35) r = r * 0.35; if (SPT[seB] < 2) r = r * 2.5; if (UTM[seA] != UTM[1]) r = r * gmK;
          SEE[j] += r * 0.22; if (SEE[j] > 1.6) SEE[j] = 1.6; if (SEE[j] >= 1) { SPT[seB] = 0; SPX[seB] = TPX[seB] * 1; SPZ[seB] = TPZ[seB] * 1; }
        }
      }
    }
  }
}
