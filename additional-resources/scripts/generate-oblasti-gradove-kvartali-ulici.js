var fs = require("fs").promises;
const csv = require("csvtojson/v2");

mainFunction();

async function mainFunction() {
  await generatePlacesAndDistricts();
  let jsonObj_neighborhoodAndStreets = await convertCSVtoJson(
    "../resources/Streets_adjusted_headers.csv",
    "../generated-resources/convertedPdf-neighborhoodAndStreets.json"
  );
  await comparePostCodesAndGenerateUpdatedPlaces(jsonObj_neighborhoodAndStreets);

  await extractNeighborhood(jsonObj_neighborhoodAndStreets);
  await extractStreets(jsonObj_neighborhoodAndStreets);

  // await extractPostCodesBasedOnPlaces(jsonObj_neighborhoodAndStreets);
  // await compareOldAndNewPlaces(jsonObj_neighborhoodAndStreets);
  // let postCodesForSofia = jsonObj_neighborhoodAndStreets.filter(val => (val.place == 'София')).map(val => val.postCode).filter((v, i, a) => a.indexOf(v) === i); // Test
}

async function convertCSVtoJson(
  csvFileNameAndLocation,
  convertedFileNameAndLocation
) {
  csv()
    .fromFile(csvFileNameAndLocation)
    .then((jsonObj) => {
      return jsonObj;
    });

  const jsonObj = await csv().fromFile(csvFileNameAndLocation);

  await writeFile(jsonObj, convertedFileNameAndLocation);
  return jsonObj;
}

async function extractNeighborhood(jsonObj) {
  let neighborhood_all = jsonObj
    .filter((val) => val.neighborhood != "")
    .map((val) => ({
      district: val.district,
      place: val.place,
      neighborhood: `${val.neighborhoodType} ${val.neighborhood}`,
      neighborhoodType: val.neighborhoodType,
      neighborhood: val.neighborhood,
      postCode: val.postCode,
    }))
    .filter(
      (arr, index, self) =>
        index ===
        self.findIndex(
          (t) =>
            t.neighborhood === arr.neighborhood &&
            t.postCode === arr.postCode &&
            t.place
        )
    );
  let neighborhoods = [];
  let neighborhood_previous = "";

  neighborhood_all.forEach((val) => {
    if (neighborhood_previous) {
      if (neighborhood_previous == val.neighborhood) {
        neighborhoods[neighborhoods.length - 1].postCodes.push(val.postCode);
      } else {
        neighborhoods.push({
          district: val.district,
          place: val.place,
          neighborhood: `${val.neighborhoodType} ${val.neighborhood}`,
          // neighborhoodType: val.neighborhoodType,
          // neighborhood: val.neighborhood,
          postCodes: [val.postCode],
        });
      }
    } else {
		neighborhoods.push({
			district: val.district,
			place: val.place,
			neighborhood: `${val.neighborhoodType} ${val.neighborhood}`,
			// neighborhoodType: val.neighborhoodType,
			// neighborhood: val.neighborhood,
			postCodes: [val.postCode],
     	 });
    }
    neighborhood_previous = val.neighborhood;
  });

  await writeFile(neighborhoods, "../generated-resources/neighborhoods.json");
  return neighborhoods;
}

async function extractStreets(jsonObj) {
  let streets_all = jsonObj
    .filter((val) => val.streetName != "")
    .map((val) => ({
      district: val.district,
      place: val.place,
      streetType: val.streetType,
      streetName: val.streetName,
      neighborhoodType: val.neighborhoodType,
      neighborhood: val.neighborhood,
      postCode: val.postCode,
    }))
    .filter(
      (arr, index, self) =>
        index ===
        self.findIndex(
          (t) =>
            t.streetName === arr.streetName &&
            t.postCode === arr.postCode &&
            t.place === arr.place
        )
    );
  let streets = [];
  let streetName_previous = "";

  streets_all.forEach((val) => {
    if (streetName_previous) {
      if (streetName_previous == val.streetName) {
        streets[streets.length - 1].postCodes.push(val.postCode);
      } else {
        streets.push({
          district: val.district,
          place: val.place,
          street: `${val.streetType} ${val.streetName}`,
          neighborhood: `${val.neighborhoodType} ${val.neighborhood}`,
          // neighborhoodType: val.neighborhoodType,
          // neighborhood: val.neighborhood,
          // streetType: val.streetType,
          // streetName: val.streetName,
          postCodes: [val.postCode],
        });
      }
    } else {
      streets.push({
        district: val.district,
        place: val.place,
        street: `${val.streetType} ${val.streetName}`,
        neighborhood: `${val.neighborhoodType} ${val.neighborhood}`,
        // neighborhoodType: val.neighborhoodType,
        // neighborhood: val.neighborhood,
        // streetType: val.streetType,
        // streetName: val.streetName,
        postCodes: [val.postCode],
      });
    }
    streetName_previous = val.streetName;
  });
  await writeFile(streets, "../generated-resources/streets.json");
  return streets;
}

async function extractPostCodesBasedOnPlaces(jsonObj) {
  let postCodesBasedOnPlace_All = jsonObj
    .map((val) => ({
      district: val.district,
      place: val.place,
      postCode: val.postCode,
    }))
    .filter(
      (arr, index, self) =>
        index === self.findIndex((t) => t.postCode === arr.postCode)
    );

  // let postCodesForSofia = jsonObj.filter(val => (val.place == 'София')).map(val => ({postCode: val.postCode, place: val.place})).filter((arr, index, self) =>
  // index === self.findIndex((t) => (t.postCode === arr.postCode)))

  let place_previous = "";
  let postCodesBasedOnPlace = [];

  postCodesBasedOnPlace_All.forEach((val) => {
    if (place_previous) {
      if (place_previous == val.place) {
        postCodesBasedOnPlace[
          postCodesBasedOnPlace.length - 1
        ].postCodes.push(val.postCode);
      } else {
        postCodesBasedOnPlace.push({
          district: val.district,
          place: val.place,
          postCodes: [val.postCode],
        });
      }
    } else {
      postCodesBasedOnPlace.push({
        district: val.district,
        place: val.place,
        postCodes: [val.postCode],
      });
    }
    place_previous = val.place;
  });

  await writeFile(
    postCodesBasedOnPlace,
    "../generated-resources/postCodesBasedOnPlace.json"
  );
  return postCodesBasedOnPlace;
}

async function getPlaces(jsonObj) {}

function compareOldAndNewPlaces(jsonObj) {
  let places_to_compare = require("../generated-resources/places.json");

  // let test = jsonObj.forEach(val => (
  //   places_to_compare.map(val_places => (val_places.place.replace(/гр. |с. |ман. /,'').includes(val.place) == false))
  // ))

  // jsonObj.forEach(val => (places_to_compare.map(val => {
  //   if (val.place != val.place) {
  //     console.log(val.place,val.place);
  //   }
  // })));

  // jsonObj.map(val => (places_to_compare.map(val => {
  //   if (val.place != val.place) {
  //     console.log(val.place,val.place);
  //   }
  // })));

  let test = jsonObj
    .filter((first) => {
      return !places_to_compare.find(
        (second) => first.place == second.place.replace(/гр. |с. |ман. /, "")
      );
    })
    .map((val) => val.place)
    .filter((v, i, a) => a.indexOf(v) === i);

  // let test = places_to_compare.filter((first) => {
  //   return !jsonObj.find((second) => first.place.replace(/гр. |с. |ман. /,'') == second.place);
  // }).map(val => val.place.replace(/гр. |с. |ман. /,'')).filter(val => (val.place != ''));

  // console.log(JSON.stringify(test));

  // places_to_compare.find((second) => first.place == second.place.replace('гр. ', '').replace('с. ',''))

  // places_to_compare.map(val => {console.log(val.place.replace(/гр. |с. |ман. /,''),val.place)})

  //  let exists = places_to_compare.map(val => val.place.replace(/гр. |с. |ман. /,'') == val.place);
  //  if (exists.includes(false)) {
  //   val.place;
  //   console.log(val.place.replace(/гр. |с. |ман. /,''), val.place);
  //  }
  //  console.log(val.place, exists.includes(false));

  // console.log('1');
  // console.log(jsonObj[0]);
  // console.log('2');

  // console.log(JSON.parse(places_to_compare)[0]);
  // console.log(places_to_compare);
}

async function comparePostCodesAndGenerateUpdatedPlaces(
  jsonObj_neighborhoodAndStreets
) {
  jsonObj_PlacesAndDistricts = await convertCSVtoJson(
    "../resources/postCode-Place-District-Municipality_adjusted_headers.csv",
    "../generated-resources/convertedPdf-places.json"
  );
  let places_to_compare = require("../generated-resources/places_basedOn_places_bulgaria.json");
  let places_new = [...places_to_compare];

  let postCodesDifferences_placesAndDistricts = jsonObj_PlacesAndDistricts
    .filter((first) => {
      return !places_to_compare.find((second) =>
        second.postCodes.includes(first.postCode)
      );
    })
    .map((val) => ({
      postCode: val.postCode,
      place: val.place,
      district: val.district,
      municipality: val.municipality,
      placeDistrictMunicipality: `${val.place} (${
        val.district != val.municipality
          ? `${val.district} | ${val.municipality}`
          : val.district
      })`,
    }))
    .filter(
      (arr, index, self) =>
        index ===
        self.findIndex(
          (t) =>
            t.postCode === arr.postCode &&
            t.place === arr.place &&
            t.district === arr.district &&
            t.municipality === arr.municipality
        )
    );

  postCodesDifferences_neighborhoodAndStreets = jsonObj_neighborhoodAndStreets
    .filter((first) => {
      return !places_to_compare.find((second) =>
        second.postCodes.includes(first.postCode)
      );
    })
    .map((val) => ({
      postCode: val.postCode,
      place: val.place,
      district: val.district,
    }))
    .filter(
      (arr, index, self) =>
        index ===
        self.findIndex(
          (t) =>
            t.postCode === arr.postCode &&
            t.place === arr.place &&
            t.district === arr.district
        )
    );

  let postCodesDifferences_Final = postCodesDifferences_placesAndDistricts
    .concat(postCodesDifferences_neighborhoodAndStreets)
    .filter(
      (arr, index, self) =>
        index ===
        self.findIndex(
          (t) => t.postCode === arr.postCode && t.place === arr.place
        )
    );

  // Add missing Post Codes
  for (let i = 0; i < places_new.length; i++) {
    let district = places_new[i].district.replace("София област", "София"); // Replace София област with София, to match the syntax in both files.
    let place = places_new[i].place.replace(/гр. |с. |ман. /, ""); // Remove the "гр. " and "с. " to match both files.
    let postCodesToAdd = postCodesDifferences_Final
      .filter((val) => val.place == place && val.district == district)
      .map((val) => val.postCode);
    if (postCodesToAdd.length > 0) {
      // console.log(places_new[i].place.replace(/гр. |с. |ман. /,''));
      places_new[i].postCodes =
        places_new[i].postCodes.concat(postCodesToAdd);
    }
  }
  // Add missing places, districts
  for (let i = 0; i < postCodesDifferences_Final.length; i++) {
    let placeFromExistingOnes = places_new.filter(
      (val) =>
        val.place.replace(/гр. |с. |ман. /, "") ==
          postCodesDifferences_Final[i].place &&
        val.district.replace("София област", "София") ==
          postCodesDifferences_Final[i].district &&
        val.postCodes.includes(postCodesDifferences_Final[i].postCode)
    );
    if (placeFromExistingOnes.length == 0) {
      places_new.push({
        place: postCodesDifferences_Final[i].place,
        district: postCodesDifferences_Final[i].district,
        municipality: postCodesDifferences_Final[i].municipality,
        postCodes: [postCodesDifferences_Final[i].postCode],
        latitude: null,
        longitude: null,
        placeDistrictMunicipality: postCodesDifferences_Final[i].placeDistrictMunicipality,
      });
    }
  }

  await writeFile(places_new, "../generated-resources/places.json");
  // await writeFile(postCodesDifferences_Final, '../generated-resources/postCodesDifferences_Final.json');
}

async function generatePlacesAndDistricts() {
  const placesEntryObject = require("../resources/places_bulgaria.json");

  let places_groupedBy_district = [];
  let placesCompleteInformation = [];
  let districts = [];
  let municipalities = [];

  for (const key_district in placesEntryObject) {
    let district = placesEntryObject[key_district];
    let array_placesCompleteInformation = [];
    districts.push(key_district);

    for (const key_municipality in district) {
	  municipalities.push(key_municipality);
      let municipality = district[key_municipality];
      for (const key_place in municipality) {
        let placeCompleteInformation = municipality[key_place];
        array_placesCompleteInformation.push({
          place: `${placeCompleteInformation.type} ${placeCompleteInformation.place}`,
          district: key_district,
          municipality: key_municipality,
          postCodes: placeCompleteInformation.postCodes,
          latitude: placeCompleteInformation.latitude,
          longitude: placeCompleteInformation.longitude,
          placeDistrictMunicipality: `${placeCompleteInformation.type} ${placeCompleteInformation.place} (${
            key_district != key_municipality
              ? `${key_district} | ${key_municipality}`
              : key_district
          })`,
        });
        placesCompleteInformation.push({
		  place: `${placeCompleteInformation.type} ${placeCompleteInformation.place}`,
          district: key_district,
          municipality: key_municipality,
          postCodes: placeCompleteInformation.postCodes,
          latitude: placeCompleteInformation.latitude,
          longitude: placeCompleteInformation.longitude,
          placeDistrictMunicipality: `${placeCompleteInformation.type} ${placeCompleteInformation.place} (${
            key_district != key_municipality
              ? `${key_district} | ${key_municipality}`
              : key_district
          })`,
        });
      }
    }
    places_groupedBy_district.push({
      district: key_district,
      places: array_placesCompleteInformation,
    });
    array_placesCompleteInformation = [];
  }
  await writeFile(placesCompleteInformation, "../generated-resources/places_basedOn_places_bulgaria.json");
  await writeFile(districts, "../generated-resources/districts.json");
  await writeFile(municipalities, "../generated-resources/municipalities.json");

  // var places_groupedBy_district = groupBy(placesFinalObject, "district"); // Not used

  await writeFile(
    places_groupedBy_district,
    "../generated-resources/places_groupedBy_district.json"
  );
}

async function writeFile(jsonToWrite, fileNameAndLocation) {
  await fs
    .writeFile(fileNameAndLocation, JSON.stringify(jsonToWrite))
    .then((results) => {
      console.log(`File *${fileNameAndLocation}* saved successfully`);
    })
    .catch((error) => {
      console.log(error);
    });
  return true;
}

var groupBy = function (xs, key) {
  // Not used
  return xs.reduce(function (rv, x) {
    (rv[x[key]] = rv[x[key]] || []).push(x);
    return rv;
  }, {});
};
