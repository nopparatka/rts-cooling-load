const _counters = {};
function nextId(type) {
  _counters[type] = (_counters[type] || 0) + 1;
  return `${type}${_counters[type]}`;
}

function newLayer(materialName = '', thicknessMm = null) {
  return { material: materialName, thicknessMm };
}

function newWall() {
  return {
    id: nextId('wall'),
    exposure: 'N',
    wallTypeName: null,
    wallCtsId: null,
    layers: [],
    uFactor: null,
    area: null,
    tilt: 90,
    surfaceColor: 'Dark',
  };
}

function newWindow() {
  return {
    id: nextId('window'),
    exposure: 'N',
    glassTypeName: null,
    layers: [],
    uFactor: null,
    area: null,
    tilt: 90,
    shading: 'w/o shading',
  };
}

function newRoof() {
  return {
    id: nextId('roof'),
    roofTypeName: null,
    roofCtsId: null,
    layers: [],
    uFactor: null,
    area: null,
    surfaceColor: 'Dark',
    tilt: 0,
    roofDirection: null,
  };
}

function newCeiling() {
  return {
    id: nextId('ceiling'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newPartition() {
  return {
    id: nextId('partition'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newFloor() {
  return {
    id: nextId('floor'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newOccupant() {
  return {
    id: nextId('occupant'),
    count: null,
    activityLevel: null,
    usageProfile: 1,
  };
}

function newLighting() {
  return {
    id: nextId('lighting'),
    lpd: null,
    watt: null,
    fixtureType: null,
    usageProfile: 1,
  };
}

function newEquipment() {
  return {
    id: nextId('equip'),
    sensible: null,
    latent: null,
    coolingType: null,
    usageProfile: 1,
  };
}

function newMisc() {
  return {
    id: nextId('misc'),
    sensible: null,
    latent: null,
    usageProfile: 1,
  };
}

function createDefaultRoomState() {
  return {
    meta: {
      language: 'en',
      unit: 'SI',
    },

    project: {
      projectName: '',
      buildingName: '',
      roomName: '',
      calculatedBy: '',
    },

    location: {
      source: null,
      country: 'Thailand',
      province: null,
      uploadedFileName: null,
      weatherData: null,
      calculatedMonth: null,
    },

    room: {
      length: null,
      width: null,
      ceilingHeight: null,
      area: null,
      volume: null,
      roomTemp: 24,
      relativeHumidity: 50,
      rtsZoneType: null,
      occupancyCategory: null,
    },

    walls: [newWall()],
    windows: [newWindow()],
    roofs: [newRoof()],
    ceilings: [],
    partitions: [],
    floors: [],

    occupants: [newOccupant()],
    lighting: [newLighting()],
    equipment: [newEquipment()],
    miscellaneous: [newMisc()],

    outdoorAir: {
      byRegulation: { ratePerArea: null, area: null, flowLs: null },
      by621: { lsPerPerson: null, lsPerM2: null, flowLs: null },
      byLeakage: { roomPressurePa: null, leakageAreaM2: null, airLeakageLs: null },
      summary: {
        enteredFlowLs: null,
        usageProfile: 1,
        allOutsideAirSystem: false,
      },
      introductionMethod: null,
      treatmentSystem: 'none',
      treatmentParams: {

        temperatureC: null,
        relativeHumidityPct: null,
        temperatureEfficiencyPct: null,
        enthalpyEfficiencyPct: null,
      },
    },

    safetyFactors: {
      ductLossPct: 5,
      fanTotalPressurePa: null,
      overallSafetyFactorPct: 10,
    },

    usageProfiles: {
      1: [0,0,0,0,0,0,0,1,1,1,1,0.5,1,1,1,1,1,0,0,0,0,0,0,0],
      2: Array(24).fill(1),
      3: Array(24).fill(1),
      4: Array(24).fill(1),
      5: Array(24).fill(1),
      6: Array(24).fill(1),
      7: Array(24).fill(1),
      8: Array(24).fill(1),
      9: Array(24).fill(1),
      10: Array(24).fill(1),
    },

    results: null,
  };
}

function recomputeRoomGeometry(state) {
  const { length, width, ceilingHeight } = state.room;
  state.room.area = (length > 0 && width > 0) ? length * width : null;
  state.room.volume = (state.room.area && ceilingHeight > 0) ? state.room.area * ceilingHeight : null;
}

function recomputeLightingWatt(state) {
  state.lighting.forEach((l) => {
    l.watt = (l.lpd > 0 && state.room.area > 0) ? l.lpd * state.room.area : null;
  });
}

const COMPONENT_FACTORIES = {
  wall: newWall, window: newWindow, roof: newRoof,
  ceiling: newCeiling, partition: newPartition, floor: newFloor,
  occupant: newOccupant, lighting: newLighting, equip: newEquipment, misc: newMisc,
};
const COMPONENT_STATE_KEY = {
  wall: 'walls', window: 'windows', roof: 'roofs',
  ceiling: 'ceilings', partition: 'partitions', floor: 'floors',
  occupant: 'occupants', lighting: 'lighting', equip: 'equipment', misc: 'miscellaneous',
};

function addComponent(state, type) {
  const factory = COMPONENT_FACTORIES[type];
  const key = COMPONENT_STATE_KEY[type];
  if (!factory || !key) throw new Error(`Unknown component type: ${type}`);
  const row = factory();
  state[key].push(row);
  return row;
}

function removeComponent(state, type, id) {
  const key = COMPONENT_STATE_KEY[type];
  const list = state[key];
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return;
  if (list.length > 1) {
    list.splice(idx, 1);
  } else {
    list[idx] = { ...COMPONENT_FACTORIES[type](), id };
  }
}
