import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { metaToAuxiliary } from "../src/meta-to-auxiliary";

describe("Metadata to Auxiliary", () => {
  it("from random kittens metadata CIP-25 V2", () => {
    const value = metaToAuxiliary({
      "721": {
        "1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417": {
          "416e76696c5465737431333536": {
            Message: [
              "Anvil encourages the webification of Cardano by offering the",
              " right tools for web developers.",
            ],
            Rarity: "Ultra rare",
            files: [
              {
                mediaType: "image/jpg",
                name: "AnvilTest #1356",
                src: "ipfs://QmPSdxKFEZtv974B68HjKWCQy7nDjLL3fT6jv93UQyeftG",
              },
            ],
            image: "ipfs://QmPSdxKFEZtv974B68HjKWCQy7nDjLL3fT6jv93UQyeftG",
            mediaType: "image/jpg",
            name: "AnvilTest #1356",
            series: "Anvil kittens",
            twitter: "https://twitter.com/ada_anvil",
          },
        },
        version: 2,
        nonce: "9f106c33109467eb",
      },
    });
    assert(isOk(value));
    expect(value.hash.to_hex()).toStrictEqual(
      "b4e5a69ed8b37260767398020debb7a7561e7668426659fd2a77f690fa0d7188",
    );
    expect(value.data.to_hex()).toStrictEqual(
      "a11902d1a378383161663636306534633538353134613266306561313637646563613334303338316535356265643461656136306263303963323131343137a1781a3431366537363639366335343635373337343331333333353336a8674d65737361676582783c416e76696c20656e636f7572616765732074686520776562696669636174696f6e206f662043617264616e6f206279206f66666572696e6720746865782020726967687420746f6f6c7320666f722077656220646576656c6f706572732e665261726974796a556c74726120726172656566696c657381a3696d656469615479706569696d6167652f6a7067646e616d656f416e76696c54657374202331333536637372637835697066733a2f2f516d505364784b46455a7476393734423638486a4b57435179376e446a4c4c336654366a7639335551796566744765696d6167657835697066733a2f2f516d505364784b46455a7476393734423638486a4b57435179376e446a4c4c336654366a76393355517965667447696d656469615479706569696d6167652f6a7067646e616d656f416e76696c54657374202331333536667365726965736d416e76696c206b697474656e736774776974746572781d68747470733a2f2f747769747465722e636f6d2f6164615f616e76696c656e6f6e636570396631303663333331303934363765626776657273696f6e02",
    );
  });

  it("CIP-20 - Message", () => {
    const value = metaToAuxiliary({
      "674": { msg: ["Anvil API"] },
    });

    assert(isOk(value));
    expect(value.hash.to_hex()).toStrictEqual(
      "10f3adb3754f246064b33bfcfd1a51a69e18821637b107fcf996e67dc5953909",
    );
    expect(value.data.to_hex()).toStrictEqual("a11902a2a1636d73678169416e76696c20415049");
  });
});
