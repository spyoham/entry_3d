// Engine settings that the measurements compare.
export const CONFIGS = {
    release: { engine: 'release', flags: {} },                                                     // what the site serves today (4.0.26)
    'dev-off': { engine: 'develop', flags: { useTurboCompiler: false, useBlockCompiler: false } }, // new build, both compilers off
    'dev-block': { engine: 'develop', flags: { useTurboCompiler: false } },                        // value-block compiler only (#3153)
    'dev-turbo': { engine: 'develop', flags: {} },                                                 // the new build as it ships
    'dev-fastmath': { engine: 'develop', flags: { turboFastMath: true } },                         // experimental option, off by default
    'dev-nofastcol': { engine: 'develop', flags: { fastPixelCollision: false } },                  // new build without the alpha-mask collision
};
// the develop branch one merge at a time (npm builds; all options at their defaults)
Object.assign(CONFIGS, {
    'npm-dev.2': { engine: 'dev.2', flags: {} },     // after #3147 (bundle split, 2026-12-04)
    'npm-dev.6': { engine: 'dev.6', flags: {} },     // after #3149 (property-panel batching, 12-14)
    'npm-dev.9': { engine: 'dev.9', flags: {} },     // after #3153 (value-block compiler, 12-15)
    'npm-dev.10': { engine: 'dev.10', flags: {} },   // after #3156 (collision reads less, 12-16)
});
