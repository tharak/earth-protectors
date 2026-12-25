// The 24 districts, in the order of tools/areas.json and maps/world.json.
// light: sky, sun, ground haze; walls and roofs: what the place is built of.
const a = (id, city, place, boss, weather, sky, sun, walls, roofs) => ({ id, city, place, boss, weather, sky, sun, walls, roofs });

export const AREAS = [
  a('sanfrancisco', 'San Francisco', 'Union Square', 'stiltwalker', 'fog', '#5d6b7a', '#ffd9b0', ['#cfc5b4', '#a9b0b3', '#b98f76', '#8f9aa0'], ['#6c6a68', '#7b7470']),
  a('chicago', 'Chicago', 'The Loop', 'bellwether', 'snow', '#4b5a70', '#ffe2c0', ['#8d7a6a', '#a34f3d', '#79838c', '#b5a48f'], ['#5c5d61', '#6d6864']),
  a('newyork', 'New York', 'Times Square', 'chandelier', 'rain', '#3f4562', '#ffcfa8', ['#8a5a4a', '#77808c', '#a89a8a', '#5f6875'], ['#54555c', '#64605f']),
  a('mexico', 'Mexico City', 'Centro Histórico', 'stiltwalker', '', '#7a5670', '#ffb27a', ['#b5573f', '#d2a066', '#c9bfae', '#8e3f45'], ['#8a5b4c', '#77605a']),
  a('bogota', 'Bogotá', 'La Candelaria', 'bellwether', 'rain', '#4f6670', '#ffd6a0', ['#d9a441', '#c4584a', '#4f8f93', '#e0d3bb'], ['#a4553c', '#93492f']),
  a('saopaulo', 'São Paulo', 'São Bento', 'chandelier', 'rain', '#565a72', '#ffc79a', ['#b7b2a8', '#94918c', '#c2a98d', '#7d8791'], ['#6e6a68', '#7d7068']),
  a('buenosaires', 'Buenos Aires', 'The Obelisk', 'stiltwalker', '', '#5a5f86', '#ffbd8a', ['#d6cbb8', '#bfae95', '#a7a39c', '#e1d8c8'], ['#77706a', '#69707a']),
  a('reykjavik', 'Reykjavík', 'Laugavegur', 'chandelier', 'snow', '#3d6a78', '#cfeaf0', ['#e8e4da', '#3f6f8c', '#b0413a', '#d9b44a'], ['#a03a34', '#2f5f6b', '#3d3f45']),
  a('london', 'London', 'Leicester Square', 'bellwether', 'rain', '#56606b', '#ffdcb5', ['#a2563f', '#cdbf9f', '#8a7a6c', '#b98d6b'], ['#5a5c62', '#6b5f5a']),
  a('paris', 'Paris', 'Châtelet', 'chandelier', '', '#6d6888', '#ffcc9c', ['#ddd0b4', '#d3c4a5', '#c9bda4', '#e3d9c3'], ['#6f7a88', '#7a8593']),
  a('venice', 'Venice', 'San Marco', 'stiltwalker', 'fog', '#6b7f86', '#ffd9b8', ['#c9725a', '#d99d6c', '#e0c9a4', '#b8574a'], ['#b0603f', '#a35538']),
  a('rome', 'Rome', 'Between Navona and the Pantheon', 'bellwether', '', '#84606a', '#ffb884', ['#d08a55', '#c86f4a', '#e0b27c', '#d9c3a0'], ['#a65b3c', '#b56b48']),
  a('berlin', 'Berlin', 'Karl-Liebknecht-Straße', 'chandelier', 'snow', '#56616e', '#ffe0c0', ['#b9b7b0', '#9ea6ab', '#c7b9a0', '#868c92'], ['#66696e', '#73706c']),
  a('istanbul', 'Istanbul', 'Galata Tower', 'stiltwalker', 'fog', '#6c6a86', '#ffc494', ['#cfa27a', '#b87a63', '#d8c7ab', '#9a8a80'], ['#a9573c', '#8a6a5a']),
  a('cairo', 'Cairo', 'Al-Muizz Street', 'bellwether', 'dust', '#a07a52', '#ffd08a', ['#d6b483', '#c79f6d', '#b98f63', '#e0c79b'], ['#a88a64', '#b89a70']),
  a('lagos', 'Lagos', 'Lagos Island', 'chandelier', 'rain', '#5a6f5e', '#ffd39a', ['#d7c39a', '#5f94a0', '#c7694e', '#e5dcc4'], ['#9a5a40', '#8a8076']),
  a('nairobi', 'Nairobi', 'City centre', 'stiltwalker', '', '#7b6a70', '#ffc58c', ['#cbbfa9', '#9aa3a4', '#b77c56', '#ded4c0'], ['#756d66', '#80786f']),
  a('capetown', 'Cape Town', 'Greenmarket Square', 'bellwether', 'fog', '#577083', '#ffd2a4', ['#e2dac8', '#d99a86', '#7fa8a8', '#c9b48c'], ['#6f7176', '#85736a']),
  a('mumbai', 'Mumbai', 'Fort', 'bellwether', 'rain', '#5e6460', '#ffcf98', ['#cdb68a', '#a77a58', '#b8b09c', '#8e6a56'], ['#86563f', '#77706a']),
  a('bangkok', 'Bangkok', 'Democracy Monument', 'stiltwalker', 'rain', '#5e5a78', '#ffc08c', ['#e0cf9e', '#c98a5a', '#d5d0c6', '#8fa08e'], ['#b3683c', '#8c5a48']),
  a('shanghai', 'Shanghai', 'The Bund', 'chandelier', 'fog', '#68707f', '#ffcf9f', ['#cfc2a8', '#b3a68f', '#9a958d', '#dacfb9'], ['#5f6a66', '#6f6c68']),
  a('seoul', 'Seoul', 'Myeong-dong', 'chandelier', 'snow', '#4f5778', '#ffd4b2', ['#c9c6c0', '#a8877a', '#8f99a6', '#d8cdbf'], ['#4f8a74', '#696b72']),
  a('tokyo', 'Tokyo', 'Shibuya Crossing', 'stiltwalker', 'rain', '#464a72', '#ffc6a8', ['#c4c4c4', '#9fa3ab', '#b7a79c', '#808894'], ['#62656d', '#74726f']),
  a('sydney', 'Sydney', 'Circular Quay', 'bellwether', '', '#5a7690', '#ffcfa0', ['#d3b487', '#a9b1b5', '#c49b6e', '#8b99a3'], ['#686d73', '#7c736a']),
];
export const areaIndex = Object.fromEntries(AREAS.map((q, i) => [q.id, i]));
