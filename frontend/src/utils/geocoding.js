// Pure worldwide & pan-India city/region geocoding filters, alias resolution, and population-weighted ranking helpers

export const POPULAR_DESTINATIONS = [
  // Global Icons
  { city: 'Tokyo', admin1: 'Tokyo', country: 'Japan', display: 'Tokyo, Tokyo, Japan', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo', population: 13960000 },
  { city: 'Kyoto', admin1: 'Kyoto', country: 'Japan', display: 'Kyoto, Kyoto, Japan', lat: 35.0116, lng: 135.7681, timezone: 'Asia/Tokyo', population: 1465000 },
  { city: 'Osaka', admin1: 'Osaka', country: 'Japan', display: 'Osaka, Osaka, Japan', lat: 34.6937, lng: 135.5023, timezone: 'Asia/Tokyo', population: 2752000 },
  { city: 'Fukuoka', admin1: 'Fukuoka', country: 'Japan', display: 'Fukuoka, Fukuoka, Japan', lat: 33.5902, lng: 130.4017, timezone: 'Asia/Tokyo', population: 1612000 },
  { city: 'Istanbul', admin1: 'Istanbul', country: 'Turkey', display: 'Istanbul, Istanbul, Turkey', lat: 41.0082, lng: 28.9784, timezone: 'Europe/Istanbul', population: 15460000 },
  { city: 'Ankara', admin1: 'Ankara', country: 'Turkey', display: 'Ankara, Ankara, Turkey', lat: 39.9334, lng: 32.8597, timezone: 'Europe/Istanbul', population: 5663000 },
  { city: 'Antalya', admin1: 'Antalya', country: 'Turkey', display: 'Antalya, Antalya, Turkey', lat: 36.8969, lng: 30.7133, timezone: 'Europe/Istanbul', population: 2548000 },
  { city: 'Paris', admin1: 'Île-de-France', country: 'France', display: 'Paris, Île-de-France, France', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris', population: 2161000 },
  { city: 'London', admin1: 'England', country: 'United Kingdom', display: 'London, England, United Kingdom', lat: 51.5074, lng: -0.1278, timezone: 'Europe/London', population: 8982000 },
  { city: 'New York', admin1: 'New York', country: 'United States', display: 'New York, New York, United States', lat: 40.7128, lng: -74.006, timezone: 'America/New_York', population: 8804000 },
  { city: 'Rome', admin1: 'Lazio', country: 'Italy', display: 'Rome, Lazio, Italy', lat: 41.9028, lng: 12.4964, timezone: 'Europe/Rome', population: 2873000 },
  { city: 'Dubai', admin1: 'Dubai', country: 'United Arab Emirates', display: 'Dubai, Dubai, United Arab Emirates', lat: 25.2048, lng: 55.2708, timezone: 'Asia/Dubai', population: 3331000 },
  { city: 'Bangkok', admin1: 'Bangkok', country: 'Thailand', display: 'Bangkok, Bangkok, Thailand', lat: 13.7563, lng: 100.5018, timezone: 'Asia/Bangkok', population: 10539000 },
  { city: 'Singapore', admin1: '', country: 'Singapore', display: 'Singapore', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore', population: 5686000 },
  { city: 'Amsterdam', admin1: 'North Holland', country: 'Netherlands', display: 'Amsterdam, North Holland, Netherlands', lat: 52.3676, lng: 4.9041, timezone: 'Europe/Amsterdam', population: 872680 },
  { city: 'Barcelona', admin1: 'Catalonia', country: 'Spain', display: 'Barcelona, Catalonia, Spain', lat: 41.3851, lng: 2.1734, timezone: 'Europe/Madrid', population: 1620000 },
  { city: 'Bali', admin1: 'Bali', country: 'Indonesia', display: 'Bali, Bali, Indonesia', lat: -8.4095, lng: 115.1889, timezone: 'Asia/Makassar', population: 4317404 },
  { city: 'Berlin', admin1: 'Berlin', country: 'Germany', display: 'Berlin, Berlin, Germany', lat: 52.52, lng: 13.405, timezone: 'Europe/Berlin', population: 3645000 },
  { city: 'Sydney', admin1: 'New South Wales', country: 'Australia', display: 'Sydney, New South Wales, Australia', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney', population: 5312000 },
  { city: 'Toronto', admin1: 'Ontario', country: 'Canada', display: 'Toronto, Ontario, Canada', lat: 43.6532, lng: -79.3832, timezone: 'America/Toronto', population: 2794000 },
  { city: 'Seoul', admin1: 'Seoul', country: 'South Korea', display: 'Seoul, Seoul, South Korea', lat: 37.5665, lng: 126.978, timezone: 'Asia/Seoul', population: 9776000 },
  { city: 'Cairo', admin1: 'Cairo', country: 'Egypt', display: 'Cairo, Cairo, Egypt', lat: 30.0444, lng: 31.2357, timezone: 'Africa/Cairo', population: 9540000 },
  { city: 'Vienna', admin1: 'Vienna', country: 'Austria', display: 'Vienna, Vienna, Austria', lat: 48.2082, lng: 16.3738, timezone: 'Europe/Vienna', population: 1911000 },
  { city: 'Prague', admin1: 'Prague', country: 'Czech Republic', display: 'Prague, Prague, Czech Republic', lat: 50.0755, lng: 14.4378, timezone: 'Europe/Prague', population: 1309000 },
  { city: 'Athens', admin1: 'Attica', country: 'Greece', display: 'Athens, Attica, Greece', lat: 37.9838, lng: 23.7275, timezone: 'Europe/Athens', population: 664046 },
  { city: 'Lisbon', admin1: 'Lisbon', country: 'Portugal', display: 'Lisbon, Lisbon, Portugal', lat: 38.7223, lng: -9.1393, timezone: 'Europe/Lisbon', population: 504718 },
  { city: 'Zurich', admin1: 'Zurich', country: 'Switzerland', display: 'Zurich, Zurich, Switzerland', lat: 47.3769, lng: 8.5417, timezone: 'Europe/Zurich', population: 421878 },
  { city: 'Kuala Lumpur', admin1: 'Kuala Lumpur', country: 'Malaysia', display: 'Kuala Lumpur, Malaysia', lat: 3.139, lng: 101.6869, timezone: 'Asia/Kuala_Lumpur', population: 1982000 },
  { city: 'Hanoi', admin1: 'Hanoi', country: 'Vietnam', display: 'Hanoi, Vietnam', lat: 21.0285, lng: 105.8542, timezone: 'Asia/Bangkok', population: 8053000 },
  { city: 'Kathmandu', admin1: 'Bagmati', country: 'Nepal', display: 'Kathmandu, Bagmati, Nepal', lat: 27.7172, lng: 85.324, timezone: 'Asia/Kathmandu', population: 1442000 },
  { city: 'Colombo', admin1: 'Western', country: 'Sri Lanka', display: 'Colombo, Western, Sri Lanka', lat: 6.9271, lng: 79.8612, timezone: 'Asia/Colombo', population: 752993 },
  { city: 'Malé', admin1: 'Kaafu', country: 'Maldives', display: 'Malé, Maldives', lat: 4.1755, lng: 73.5093, timezone: 'Indian/Maldives', population: 252768 },

  // Comprehensive Pan-India Coverage (Metros, States/UTs, Tier-2/3 Cities, Hill Stations, Heritage, Coast & Northeast)
  { city: 'Delhi', admin1: 'Delhi', country: 'India', display: 'Delhi, Delhi, India', lat: 28.6139, lng: 77.209, timezone: 'Asia/Kolkata', population: 16787941, altNames: ['new delhi'] },
  { city: 'Mumbai', admin1: 'Maharashtra', country: 'India', display: 'Mumbai, Maharashtra, India', lat: 19.076, lng: 72.8777, timezone: 'Asia/Kolkata', population: 12442373, altNames: ['bombay'] },
  { city: 'Bengaluru', admin1: 'Karnataka', country: 'India', display: 'Bengaluru, Karnataka, India', lat: 12.9716, lng: 77.5946, timezone: 'Asia/Kolkata', population: 8495492, altNames: ['bangalore', 'bengalooru'] },
  { city: 'Hyderabad', admin1: 'Telangana', country: 'India', display: 'Hyderabad, Telangana, India', lat: 17.385, lng: 78.4867, timezone: 'Asia/Kolkata', population: 6809970 },
  { city: 'Ahmedabad', admin1: 'Gujarat', country: 'India', display: 'Ahmedabad, Gujarat, India', lat: 23.0225, lng: 72.5714, timezone: 'Asia/Kolkata', population: 5577940 },
  { city: 'Chennai', admin1: 'Tamil Nadu', country: 'India', display: 'Chennai, Tamil Nadu, India', lat: 13.0827, lng: 80.2707, timezone: 'Asia/Kolkata', population: 4681087, altNames: ['madras'] },
  { city: 'Kolkata', admin1: 'West Bengal', country: 'India', display: 'Kolkata, West Bengal, India', lat: 22.5726, lng: 88.3639, timezone: 'Asia/Kolkata', population: 4496694, altNames: ['calcutta'] },
  { city: 'Surat', admin1: 'Gujarat', country: 'India', display: 'Surat, Gujarat, India', lat: 21.1702, lng: 72.8311, timezone: 'Asia/Kolkata', population: 4467797 },
  { city: 'Pune', admin1: 'Maharashtra', country: 'India', display: 'Pune, Maharashtra, India', lat: 18.5204, lng: 73.8567, timezone: 'Asia/Kolkata', population: 3124458, altNames: ['poona'] },
  { city: 'Jaipur', admin1: 'Rajasthan', country: 'India', display: 'Jaipur, Rajasthan, India', lat: 26.9124, lng: 75.7873, timezone: 'Asia/Kolkata', population: 3046163 },
  { city: 'Lucknow', admin1: 'Uttar Pradesh', country: 'India', display: 'Lucknow, Uttar Pradesh, India', lat: 26.8467, lng: 80.9462, timezone: 'Asia/Kolkata', population: 2817105 },
  { city: 'Kanpur', admin1: 'Uttar Pradesh', country: 'India', display: 'Kanpur, Uttar Pradesh, India', lat: 26.4499, lng: 80.3319, timezone: 'Asia/Kolkata', population: 2765348 },
  { city: 'Nagpur', admin1: 'Maharashtra', country: 'India', display: 'Nagpur, Maharashtra, India', lat: 21.1458, lng: 79.0882, timezone: 'Asia/Kolkata', population: 2405665 },
  { city: 'Indore', admin1: 'Madhya Pradesh', country: 'India', display: 'Indore, Madhya Pradesh, India', lat: 22.7196, lng: 75.8577, timezone: 'Asia/Kolkata', population: 1994397 },
  { city: 'Bhopal', admin1: 'Madhya Pradesh', country: 'India', display: 'Bhopal, Madhya Pradesh, India', lat: 23.2599, lng: 77.4126, timezone: 'Asia/Kolkata', population: 1798218 },
  { city: 'Visakhapatnam', admin1: 'Andhra Pradesh', country: 'India', display: 'Visakhapatnam, Andhra Pradesh, India', lat: 17.6868, lng: 83.2185, timezone: 'Asia/Kolkata', population: 1728128, altNames: ['vizag'] },
  { city: 'Patna', admin1: 'Bihar', country: 'India', display: 'Patna, Bihar, India', lat: 25.5941, lng: 85.1376, timezone: 'Asia/Kolkata', population: 1684222 },
  { city: 'Vadodara', admin1: 'Gujarat', country: 'India', display: 'Vadodara, Gujarat, India', lat: 22.3072, lng: 73.1812, timezone: 'Asia/Kolkata', population: 1670806, altNames: ['baroda'] },
  { city: 'Agra', admin1: 'Uttar Pradesh', country: 'India', display: 'Agra, Uttar Pradesh, India', lat: 27.1767, lng: 78.0081, timezone: 'Asia/Kolkata', population: 1585704 },
  { city: 'Nashik', admin1: 'Maharashtra', country: 'India', display: 'Nashik, Maharashtra, India', lat: 19.9975, lng: 73.7898, timezone: 'Asia/Kolkata', population: 1486053 },
  { city: 'Goa', admin1: 'Goa', country: 'India', display: 'Goa, India', lat: 15.2993, lng: 74.124, timezone: 'Asia/Kolkata', population: 1458545, altNames: ['north goa', 'south goa', 'panaji', 'panjim', 'calangute', 'baga'] },
  { city: 'Panaji', admin1: 'Goa', country: 'India', display: 'Panaji, Goa, India', lat: 15.4909, lng: 73.8278, timezone: 'Asia/Kolkata', population: 114759, altNames: ['panjim', 'goa'] },
  { city: 'Varanasi', admin1: 'Uttar Pradesh', country: 'India', display: 'Varanasi, Uttar Pradesh, India', lat: 25.3176, lng: 82.9739, timezone: 'Asia/Kolkata', population: 1198491, altNames: ['benares', 'banaras', 'kashi'] },
  { city: 'Srinagar', admin1: 'Jammu and Kashmir', country: 'India', display: 'Srinagar, Jammu and Kashmir, India', lat: 34.0837, lng: 74.7973, timezone: 'Asia/Kolkata', population: 1180570, altNames: ['kashmir'] },
  { city: 'Aurangabad', admin1: 'Maharashtra', country: 'India', display: 'Aurangabad, Maharashtra, India', lat: 19.8762, lng: 75.3433, timezone: 'Asia/Kolkata', population: 1175116, altNames: ['chhatrapati sambhajinagar', 'ellora', 'ajanta'] },
  { city: 'Amritsar', admin1: 'Punjab', country: 'India', display: 'Amritsar, Punjab, India', lat: 31.634, lng: 74.8723, timezone: 'Asia/Kolkata', population: 1132383 },
  { city: 'Prayagraj', admin1: 'Uttar Pradesh', country: 'India', display: 'Prayagraj, Uttar Pradesh, India', lat: 25.4358, lng: 81.8463, timezone: 'Asia/Kolkata', population: 1112544, altNames: ['allahabad'] },
  { city: 'Ranchi', admin1: 'Jharkhand', country: 'India', display: 'Ranchi, Jharkhand, India', lat: 23.3441, lng: 85.3096, timezone: 'Asia/Kolkata', population: 1073427 },
  { city: 'Vijayawada', admin1: 'Andhra Pradesh', country: 'India', display: 'Vijayawada, Andhra Pradesh, India', lat: 16.5062, lng: 80.648, timezone: 'Asia/Kolkata', population: 1034358 },
  { city: 'Jodhpur', admin1: 'Rajasthan', country: 'India', display: 'Jodhpur, Rajasthan, India', lat: 26.2389, lng: 73.0243, timezone: 'Asia/Kolkata', population: 1033756 },
  { city: 'Madurai', admin1: 'Tamil Nadu', country: 'India', display: 'Madurai, Tamil Nadu, India', lat: 9.9252, lng: 78.1198, timezone: 'Asia/Kolkata', population: 1017865 },
  { city: 'Raipur', admin1: 'Chhattisgarh', country: 'India', display: 'Raipur, Chhattisgarh, India', lat: 21.2514, lng: 81.6296, timezone: 'Asia/Kolkata', population: 1010433 },
  { city: 'Chandigarh', admin1: 'Chandigarh', country: 'India', display: 'Chandigarh, India', lat: 30.7333, lng: 76.7794, timezone: 'Asia/Kolkata', population: 961587 },
  { city: 'Guwahati', admin1: 'Assam', country: 'India', display: 'Guwahati, Assam, India', lat: 26.1445, lng: 91.7362, timezone: 'Asia/Kolkata', population: 957352, altNames: ['gauhati', 'assam'] },
  { city: 'Mysuru', admin1: 'Karnataka', country: 'India', display: 'Mysuru, Karnataka, India', lat: 12.2958, lng: 76.6394, timezone: 'Asia/Kolkata', population: 920550, altNames: ['mysore'] },
  { city: 'Thiruvananthapuram', admin1: 'Kerala', country: 'India', display: 'Thiruvananthapuram, Kerala, India', lat: 8.5241, lng: 76.9366, timezone: 'Asia/Kolkata', population: 752490, altNames: ['trivandrum'] },
  { city: 'Bhubaneswar', admin1: 'Odisha', country: 'India', display: 'Bhubaneswar, Odisha, India', lat: 20.2961, lng: 85.8245, timezone: 'Asia/Kolkata', population: 837737 },
  { city: 'Dehradun', admin1: 'Uttarakhand', country: 'India', display: 'Dehradun, Uttarakhand, India', lat: 30.3165, lng: 78.0322, timezone: 'Asia/Kolkata', population: 706124 },
  { city: 'Kochi', admin1: 'Kerala', country: 'India', display: 'Kochi, Kerala, India', lat: 9.9312, lng: 76.2673, timezone: 'Asia/Kolkata', population: 677381, altNames: ['cochin', 'fort kochi'] },
  { city: 'Jamshedpur', admin1: 'Jharkhand', country: 'India', display: 'Jamshedpur, Jharkhand, India', lat: 22.8046, lng: 86.2029, timezone: 'Asia/Kolkata', population: 629659 },
  { city: 'Mangaluru', admin1: 'Karnataka', country: 'India', display: 'Mangaluru, Karnataka, India', lat: 12.9141, lng: 74.856, timezone: 'Asia/Kolkata', population: 623841, altNames: ['mangalore'] },
  { city: 'Belagavi', admin1: 'Karnataka', country: 'India', display: 'Belagavi, Karnataka, India', lat: 15.8497, lng: 74.4977, timezone: 'Asia/Kolkata', population: 490045, altNames: ['belgaum'] },
  { city: 'Udaipur', admin1: 'Rajasthan', country: 'India', display: 'Udaipur, Rajasthan, India', lat: 24.5854, lng: 73.7125, timezone: 'Asia/Kolkata', population: 451100 },
  { city: 'Kozhikode', admin1: 'Kerala', country: 'India', display: 'Kozhikode, Kerala, India', lat: 11.2588, lng: 75.7804, timezone: 'Asia/Kolkata', population: 432097, altNames: ['calicut'] },
  { city: 'Tirupati', admin1: 'Andhra Pradesh', country: 'India', display: 'Tirupati, Andhra Pradesh, India', lat: 13.6288, lng: 79.4192, timezone: 'Asia/Kolkata', population: 374260 },
  { city: 'Thrissur', admin1: 'Kerala', country: 'India', display: 'Thrissur, Kerala, India', lat: 10.5276, lng: 76.2144, timezone: 'Asia/Kolkata', population: 315957, altNames: ['trichur'] },
  { city: 'Ayodhya', admin1: 'Uttar Pradesh', country: 'India', display: 'Ayodhya, Uttar Pradesh, India', lat: 26.7922, lng: 82.1998, timezone: 'Asia/Kolkata', population: 247510 },
  { city: 'Puducherry', admin1: 'Puducherry', country: 'India', display: 'Puducherry, India', lat: 11.9416, lng: 79.8083, timezone: 'Asia/Kolkata', population: 244377, altNames: ['pondicherry', 'pondy'] },
  { city: 'Haridwar', admin1: 'Uttarakhand', country: 'India', display: 'Haridwar, Uttarakhand, India', lat: 29.9457, lng: 78.1642, timezone: 'Asia/Kolkata', population: 228832 },
  { city: 'Puri', admin1: 'Odisha', country: 'India', display: 'Puri, Odisha, India', lat: 19.8135, lng: 85.8312, timezone: 'Asia/Kolkata', population: 200564 },
  { city: 'Alappuzha', admin1: 'Kerala', country: 'India', display: 'Alappuzha, Kerala, India', lat: 9.4981, lng: 76.3388, timezone: 'Asia/Kolkata', population: 174176, altNames: ['alleppey'] },
  { city: 'Shimla', admin1: 'Himachal Pradesh', country: 'India', display: 'Shimla, Himachal Pradesh, India', lat: 31.1048, lng: 77.1734, timezone: 'Asia/Kolkata', population: 169578, altNames: ['simla'] },
  { city: 'Shillong', admin1: 'Meghalaya', country: 'India', display: 'Shillong, Meghalaya, India', lat: 25.5788, lng: 91.8933, timezone: 'Asia/Kolkata', population: 143229, altNames: ['meghalaya'] },
  { city: 'Udupi', admin1: 'Karnataka', country: 'India', display: 'Udupi, Karnataka, India', lat: 13.3409, lng: 74.7421, timezone: 'Asia/Kolkata', population: 144960 },
  { city: 'Darjeeling', admin1: 'West Bengal', country: 'India', display: 'Darjeeling, West Bengal, India', lat: 27.041, lng: 88.2663, timezone: 'Asia/Kolkata', population: 118805 },
  { city: 'Chikkamagaluru', admin1: 'Karnataka', country: 'India', display: 'Chikkamagaluru, Karnataka, India', lat: 13.3161, lng: 75.772, timezone: 'Asia/Kolkata', population: 118401, altNames: ['chikmagalur'] },
  { city: 'Rishikesh', admin1: 'Uttarakhand', country: 'India', display: 'Rishikesh, Uttarakhand, India', lat: 30.0869, lng: 78.2676, timezone: 'Asia/Kolkata', population: 102138 },
  { city: 'Port Blair', admin1: 'Andaman and Nicobar Islands', country: 'India', display: 'Port Blair, Andaman and Nicobar Islands, India', lat: 11.6234, lng: 92.7265, timezone: 'Asia/Kolkata', population: 108058, altNames: ['andaman', 'andaman and nicobar'] },
  { city: 'Gangtok', admin1: 'Sikkim', country: 'India', display: 'Gangtok, Sikkim, India', lat: 27.3314, lng: 88.6138, timezone: 'Asia/Kolkata', population: 100286, altNames: ['sikkim'] },
  { city: 'Ramanagara', admin1: 'Karnataka', country: 'India', display: 'Ramanagara, Karnataka, India', lat: 12.715, lng: 77.281, timezone: 'Asia/Kolkata', population: 95167 },
  { city: 'Ooty', admin1: 'Tamil Nadu', country: 'India', display: 'Ooty, Tamil Nadu, India', lat: 11.4102, lng: 76.695, timezone: 'Asia/Kolkata', population: 88430, altNames: ['udhagamandalam', 'nilgiris'] },
  { city: 'Deoband', admin1: 'Uttar Pradesh', country: 'India', display: 'Deoband, Uttar Pradesh, India', lat: 29.6958, lng: 77.6808, timezone: 'Asia/Kolkata', population: 88171 },
  { city: 'Channapatna', admin1: 'Karnataka', country: 'India', display: 'Channapatna, Karnataka, India', lat: 12.6518, lng: 77.2067, timezone: 'Asia/Kolkata', population: 71942 },
  { city: 'Jaisalmer', admin1: 'Rajasthan', country: 'India', display: 'Jaisalmer, Rajasthan, India', lat: 26.9157, lng: 70.9083, timezone: 'Asia/Kolkata', population: 65471 },
  { city: 'Nainital', admin1: 'Uttarakhand', country: 'India', display: 'Nainital, Uttarakhand, India', lat: 29.3919, lng: 79.4542, timezone: 'Asia/Kolkata', population: 41377 },
  { city: 'Coorg (Kodagu)', admin1: 'Karnataka', country: 'India', display: 'Coorg (Kodagu), Karnataka, India', lat: 12.3375, lng: 75.8069, timezone: 'Asia/Kolkata', population: 554519, altNames: ['coorg', 'kodagu', 'madikeri'] },
  { city: 'Wayanad', admin1: 'Kerala', country: 'India', display: 'Wayanad, Kerala, India', lat: 11.6854, lng: 76.132, timezone: 'Asia/Kolkata', population: 817420, altNames: ['kalpetta'] },
  { city: 'Ladakh', admin1: 'Ladakh', country: 'India', display: 'Ladakh, India', lat: 34.1526, lng: 77.5771, timezone: 'Asia/Kolkata', population: 274289, altNames: ['leh', 'pangong', 'nubra'] },
  { city: 'Leh', admin1: 'Ladakh', country: 'India', display: 'Leh, Ladakh, India', lat: 34.1526, lng: 77.5771, timezone: 'Asia/Kolkata', population: 30870, altNames: ['ladakh'] },
  { city: 'Munnar', admin1: 'Kerala', country: 'India', display: 'Munnar, Kerala, India', lat: 10.0889, lng: 77.0595, timezone: 'Asia/Kolkata', population: 32029 },
  { city: 'Kodaikanal', admin1: 'Tamil Nadu', country: 'India', display: 'Kodaikanal, Tamil Nadu, India', lat: 10.2381, lng: 77.4892, timezone: 'Asia/Kolkata', population: 36501 },
  { city: 'Manali', admin1: 'Himachal Pradesh', country: 'India', display: 'Manali, Himachal Pradesh, India', lat: 32.2432, lng: 77.1892, timezone: 'Asia/Kolkata', population: 8096 },
  { city: 'Dharamshala', admin1: 'Himachal Pradesh', country: 'India', display: 'Dharamshala, Himachal Pradesh, India', lat: 32.219, lng: 76.3234, timezone: 'Asia/Kolkata', population: 53543, altNames: ['mcleod ganj'] },
  { city: 'Mussoorie', admin1: 'Uttarakhand', country: 'India', display: 'Mussoorie, Uttarakhand, India', lat: 30.4598, lng: 78.0644, timezone: 'Asia/Kolkata', population: 30118 },
  { city: 'Hampi', admin1: 'Karnataka', country: 'India', display: 'Hampi, Karnataka, India', lat: 15.335, lng: 76.46, timezone: 'Asia/Kolkata', population: 2777, altNames: ['hosapete', 'hospet'] },
  { city: 'Gokarna', admin1: 'Karnataka', country: 'India', display: 'Gokarna, Karnataka, India', lat: 14.5479, lng: 74.3188, timezone: 'Asia/Kolkata', population: 25851 },
  { city: 'Varkala', admin1: 'Kerala', country: 'India', display: 'Varkala, Kerala, India', lat: 8.7379, lng: 76.7163, timezone: 'Asia/Kolkata', population: 40048 },
  { city: 'Shirdi', admin1: 'Maharashtra', country: 'India', display: 'Shirdi, Maharashtra, India', lat: 19.7645, lng: 74.4762, timezone: 'Asia/Kolkata', population: 36004 },
  { city: 'Lonavala', admin1: 'Maharashtra', country: 'India', display: 'Lonavala, Maharashtra, India', lat: 18.7557, lng: 73.4091, timezone: 'Asia/Kolkata', population: 57698 },
  { city: 'Mahabaleshwar', admin1: 'Maharashtra', country: 'India', display: 'Mahabaleshwar, Maharashtra, India', lat: 17.9307, lng: 73.6477, timezone: 'Asia/Kolkata', population: 12736 },
  { city: 'Pushkar', admin1: 'Rajasthan', country: 'India', display: 'Pushkar, Rajasthan, India', lat: 26.4899, lng: 74.5521, timezone: 'Asia/Kolkata', population: 21626 },
  { city: 'Rameswaram', admin1: 'Tamil Nadu', country: 'India', display: 'Rameswaram, Tamil Nadu, India', lat: 9.2876, lng: 79.3129, timezone: 'Asia/Kolkata', population: 44856 },
  { city: 'Kanniyakumari', admin1: 'Tamil Nadu', country: 'India', display: 'Kanniyakumari, Tamil Nadu, India', lat: 8.0883, lng: 77.5385, timezone: 'Asia/Kolkata', population: 22453, altNames: ['kanyakumari'] },
  { city: 'Mahabalipuram', admin1: 'Tamil Nadu', country: 'India', display: 'Mahabalipuram, Tamil Nadu, India', lat: 12.6208, lng: 80.1945, timezone: 'Asia/Kolkata', population: 15172, altNames: ['mamallapuram'] },
  { city: 'Spiti Valley', admin1: 'Himachal Pradesh', country: 'India', display: 'Spiti Valley, Himachal Pradesh, India', lat: 32.2461, lng: 78.0349, timezone: 'Asia/Kolkata', population: 12457, altNames: ['spiti', 'kaza'] },
  { city: 'Tawang', admin1: 'Arunachal Pradesh', country: 'India', display: 'Tawang, Arunachal Pradesh, India', lat: 27.586, lng: 91.859, timezone: 'Asia/Kolkata', population: 11202 },
  { city: 'Mawlynnong', admin1: 'Meghalaya', country: 'India', display: 'Mawlynnong, Meghalaya, India', lat: 25.202, lng: 91.916, timezone: 'Asia/Kolkata', population: 950 },
  { city: 'Khajuraho', admin1: 'Madhya Pradesh', country: 'India', display: 'Khajuraho, Madhya Pradesh, India', lat: 24.8318, lng: 79.9199, timezone: 'Asia/Kolkata', population: 24481 },
  { city: 'Bodh Gaya', admin1: 'Bihar', country: 'India', display: 'Bodh Gaya, Bihar, India', lat: 24.6961, lng: 84.9913, timezone: 'Asia/Kolkata', population: 38439 },
  { city: 'Bhuj (Rann of Kutch)', admin1: 'Gujarat', country: 'India', display: 'Bhuj, Gujarat, India', lat: 23.2419, lng: 69.6669, timezone: 'Asia/Kolkata', population: 148834, altNames: ['kutch', 'rann of kutch', 'dhordo'] },
  { city: 'Dwarka', admin1: 'Gujarat', country: 'India', display: 'Dwarka, Gujarat, India', lat: 22.2442, lng: 68.9685, timezone: 'Asia/Kolkata', population: 38873 },
  { city: 'Lakshadweep', admin1: 'Lakshadweep', country: 'India', display: 'Lakshadweep, India', lat: 10.5667, lng: 72.6417, timezone: 'Asia/Kolkata', population: 64473, altNames: ['kavaratti', 'agatti', 'bangaram'] },
  { city: 'Itanagar', admin1: 'Arunachal Pradesh', country: 'India', display: 'Itanagar, Arunachal Pradesh, India', lat: 27.0844, lng: 93.6053, timezone: 'Asia/Kolkata', population: 59490 },
  { city: 'Imphal', admin1: 'Manipur', country: 'India', display: 'Imphal, Manipur, India', lat: 24.817, lng: 93.9368, timezone: 'Asia/Kolkata', population: 268243 },
  { city: 'Kohima', admin1: 'Nagaland', country: 'India', display: 'Kohima, Nagaland, India', lat: 25.6751, lng: 94.1086, timezone: 'Asia/Kolkata', population: 99039 },
  { city: 'Aizawl', admin1: 'Mizoram', country: 'India', display: 'Aizawl, Mizoram, India', lat: 23.7271, lng: 92.7176, timezone: 'Asia/Kolkata', population: 293416 },
  { city: 'Agartala', admin1: 'Tripura', country: 'India', display: 'Agartala, Tripura, India', lat: 23.8315, lng: 91.2868, timezone: 'Asia/Kolkata', population: 400004 },
  { city: 'Diu', admin1: 'Dadra and Nagar Haveli and Daman and Diu', country: 'India', display: 'Diu, India', lat: 20.7144, lng: 70.9874, timezone: 'Asia/Kolkata', population: 23991 },
  { city: 'Konark', admin1: 'Odisha', country: 'India', display: 'Konark, Odisha, India', lat: 19.8876, lng: 86.0945, timezone: 'Asia/Kolkata', population: 16779 }
];

// Populated places + states/districts/islands/valleys — still excludes airports, peaks, hills, railway stations, etc.
export const POPULATED_FEATURE_CODES = new Set([
  'PPLC',
  'PPLA',
  'PPLA2',
  'PPLA3',
  'PPLA4',
  'PPL',
  'PPLS',
  'PPLX',
  'ADM1',
  'ADM2',
  'ADM3',
  'ISL',
  'VAL'
]);

const PHOTON_ALLOWED_TYPES = new Set([
  'city',
  'town',
  'village',
  'municipality',
  'district',
  'county',
  'state',
  'region',
  'province',
  'locality',
  'suburb',
  'hamlet',
  'quarter',
  'borough',
  'island',
  'valley'
]);

const PHOTON_EXCLUDED_OSM_KEYS = new Set([
  'aeroway',
  'tourism',
  'amenity',
  'railway',
  'historic',
  'leisure',
  'natural',
  'shop',
  'highway',
  'building',
  'office'
]);

const NON_PLACE_NAME_RE = /\b(airport|airfield|helipad|heliport|tolgate|toll gate|railway station|train station|metro station|bus stand|bus terminal|terminal|junction railway)\b/i;

export const CITY_QUERY_ALIASES = {
  mysore: 'Mysuru',
  bangalore: 'Bengaluru',
  bengalooru: 'Bengaluru',
  bombay: 'Mumbai',
  madras: 'Chennai',
  calcutta: 'Kolkata',
  poona: 'Pune',
  trivandrum: 'Thiruvananthapuram',
  cochin: 'Kochi',
  benares: 'Varanasi',
  banaras: 'Varanasi',
  kashi: 'Varanasi',
  baroda: 'Vadodara',
  mangalore: 'Mangaluru',
  calicut: 'Kozhikode',
  pondicherry: 'Puducherry',
  allahabad: 'Prayagraj',
  gurgaon: 'Gurugram',
  ooty: 'Udhagamandalam',
  coorg: 'Kodagu',
  alleppey: 'Alappuzha',
  simla: 'Shimla',
  panjim: 'Panaji',
  kanyakumari: 'Kanniyakumari',
  vizag: 'Visakhapatnam',
  gauhati: 'Guwahati',
  tanjore: 'Thanjavur',
  trichy: 'Tiruchirappalli',
  belgaum: 'Belagavi',
  chikmagalur: 'Chikkamagaluru',
  hospet: 'Hosapete',
  hubli: 'Hubballi',
  shimoga: 'Shivamogga',
  tumkur: 'Tumakuru',
  quilon: 'Kollam',
  trichur: 'Thrissur',
  cannanore: 'Kannur',
  palghat: 'Palakkad'
};

export function resolveSearchAlias(query) {
  const q = (query || '').trim();
  const qLower = q.toLowerCase();
  return CITY_QUERY_ALIASES[qLower] || q;
}

export function formatPlaceLabel(name, admin1, country) {
  const parts = [];
  const n = (name || '').trim();
  const a = (admin1 || '').trim();
  const c = (country || '').trim();
  if (n) parts.push(n);
  if (a && a.toLowerCase() !== c.toLowerCase() && a.toLowerCase() !== n.toLowerCase()) parts.push(a);
  if (c && (parts.length === 0 || c.toLowerCase() !== n.toLowerCase())) parts.push(c);
  return parts.join(', ');
}

export function matchLocalGazetteer(rawQuery) {
  const qLower = (rawQuery || '').trim().toLowerCase();
  if (qLower.length < 2) return [];
  const aliasLower = resolveSearchAlias(rawQuery).toLowerCase();

  return POPULAR_DESTINATIONS.filter((p) => {
    const cityL = p.city.toLowerCase();
    const adminL = (p.admin1 || '').toLowerCase();
    const countryL = (p.country || '').toLowerCase();
    const displayL = (p.display || '').toLowerCase();
    const alts = Array.isArray(p.altNames) ? p.altNames : [];
    return (
      cityL.includes(qLower) ||
      cityL.includes(aliasLower) ||
      adminL.includes(qLower) ||
      countryL.includes(qLower) ||
      displayL.includes(qLower) ||
      alts.some((alt) => alt.includes(qLower) || qLower.includes(alt))
    );
  }).map((p) => ({
    id: `local-${p.display}`,
    name: p.city,
    admin1: p.admin1,
    country: p.country,
    primary: p.display,
    lat: p.lat,
    lng: p.lng,
    timezone: p.timezone || null,
    population: p.population || 0,
    altNames: p.altNames || [],
    source: 'gazetteer'
  }));
}

export function rankAndDeduplicatePlaces(items, rawQuery) {
  const qLower = (rawQuery || '').trim().toLowerCase();
  const aliasTarget = resolveSearchAlias(rawQuery).toLowerCase();

  const sorted = [...items].sort((a, b) => {
    const aName = (a.name || '').toLowerCase();
    const bName = (b.name || '').toLowerCase();
    const aAlts = Array.isArray(a.altNames) ? a.altNames : [];
    const bAlts = Array.isArray(b.altNames) ? b.altNames : [];
    const aPop = Number(a.population) || 0;
    const bPop = Number(b.population) || 0;

    const aAliasHit =
      (aliasTarget !== qLower && aName === aliasTarget) || aAlts.some((alt) => alt === qLower || alt.startsWith(qLower))
        ? 1
        : 0;
    const bAliasHit =
      (aliasTarget !== qLower && bName === aliasTarget) || bAlts.some((alt) => alt === qLower || alt.startsWith(qLower))
        ? 1
        : 0;
    if (aAliasHit !== bAliasHit) return bAliasHit - aAliasHit;

    // Require meaningful population (>= 20k) or >= 6-char query for exact boost so tiny hamlets ('Beng', pop 0) never outrank 'Bengaluru' (8.5M)
    // Exception: exact single-word famous region names with pop > 10k or query 'goa'/'leh' match directly while population breaks ties (Goa, India 1.45M >> Goa, Philippines)
    const aExact = aName === qLower && (aPop >= 10000 || qLower.length >= 6) ? 1 : 0;
    const bExact = bName === qLower && (bPop >= 10000 || qLower.length >= 6) ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;

    const aPrefix =
      aName.startsWith(qLower) ||
      aName.startsWith(aliasTarget) ||
      aAlts.some((alt) => alt.startsWith(qLower))
        ? 1
        : 0;
    const bPrefix =
      bName.startsWith(qLower) ||
      bName.startsWith(aliasTarget) ||
      bAlts.some((alt) => alt.startsWith(qLower))
        ? 1
        : 0;
    if (aPrefix !== bPrefix) return bPrefix - aPrefix;

    return bPop - aPop;
  });

  const seenLabels = new Set();
  const deduped = [];
  for (const item of sorted) {
    if (!item.primary || !Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
    const key = item.primary.toLowerCase();
    if (seenLabels.has(key)) continue;
    seenLabels.add(key);
    deduped.push(item);
  }
  return deduped;
}

export function filterAndRankOpenMeteoResults(rawResults, rawQuery) {
  const filtered = (Array.isArray(rawResults) ? rawResults : []).filter((item) => {
    const fcode = String(item.feature_code || '').toUpperCase();
    if (!POPULATED_FEATURE_CODES.has(fcode)) return false;
    const nameLower = String(item.name || '').toLowerCase();
    if (NON_PLACE_NAME_RE.test(nameLower)) return false;
    return true;
  });

  const mapped = filtered.map((item) => ({
    id: `om-${item.id || `${item.name}-${item.latitude}`}`,
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    primary: formatPlaceLabel(item.name, item.admin1, item.country),
    lat: Number(item.latitude),
    lng: Number(item.longitude),
    timezone: item.timezone || null,
    population: Number(item.population) || 0,
    source: 'open-meteo'
  }));

  return rankAndDeduplicatePlaces(mapped, rawQuery).slice(0, 10);
}

const PHOTON_TYPE_WEIGHT = {
  city: 500000,
  state: 450000,
  region: 250000,
  province: 250000,
  town: 80000,
  county: 60000,
  district: 50000,
  municipality: 40000,
  island: 25000,
  suburb: 15000,
  quarter: 12000,
  borough: 12000,
  locality: 10000,
  village: 8000,
  valley: 6000,
  hamlet: 2000
};

export function filterAndRankPhotonResults(features, rawQuery) {
  const filtered = (Array.isArray(features) ? features : []).filter((feat) => {
    const props = feat?.properties || {};
    const type = String(props.type || props.osm_value || '').toLowerCase();
    const osmKey = String(props.osm_key || '').toLowerCase();
    if (!PHOTON_ALLOWED_TYPES.has(type)) return false;
    if (PHOTON_EXCLUDED_OSM_KEYS.has(osmKey)) return false;
    const name = String(props.name || props.city || props.town || props.village || '');
    if (!name || NON_PLACE_NAME_RE.test(name)) return false;
    return true;
  });

  const mapped = filtered.map((feat, idx) => {
    const props = feat.properties || {};
    const coords = feat.geometry?.coordinates || [];
    const type = String(props.type || props.osm_value || '').toLowerCase();
    const name = props.name || props.city || props.town || props.village || props.county || props.state || '';
    const admin1 = props.state || (type !== 'county' ? props.county : '') || '';
    const country = props.country || '';
    return {
      id: `ph-${props.osm_id || idx}-${name}`,
      name,
      admin1,
      country,
      primary: formatPlaceLabel(name, admin1, country),
      lat: Number(coords[1]),
      lng: Number(coords[0]),
      timezone: null,
      population: PHOTON_TYPE_WEIGHT[type] || 5000,
      source: 'photon'
    };
  });

  return rankAndDeduplicatePlaces(mapped, rawQuery).slice(0, 10);
}

export function filterAndRankNominatimResults(rawResults, rawQuery) {
  const allowedClasses = new Set(['place', 'boundary']);
  const filtered = (Array.isArray(rawResults) ? rawResults : []).filter((item) => {
    const cls = String(item.class || '').toLowerCase();
    const type = String(item.type || item.addresstype || '').toLowerCase();
    if (!allowedClasses.has(cls) && !PHOTON_ALLOWED_TYPES.has(type)) return false;
    const name = String(item.name || (item.display_name || '').split(',')[0] || '');
    if (!name || NON_PLACE_NAME_RE.test(name)) return false;
    return true;
  });

  const mapped = filtered.map((item, idx) => {
    const addr = item.address || {};
    const name = item.name || addr.city || addr.town || addr.village || addr.state || (item.display_name || '').split(',')[0].trim();
    const admin1 = addr.state || addr.state_district || addr.county || '';
    const country = addr.country || '';
    return {
      id: `nom-${item.place_id || idx}-${name}`,
      name,
      admin1,
      country,
      primary: formatPlaceLabel(name, admin1, country),
      lat: Number(item.lat),
      lng: Number(item.lon),
      timezone: null,
      population: Math.round((Number(item.importance) || 0.3) * 100000),
      source: 'nominatim'
    };
  });

  return rankAndDeduplicatePlaces(mapped, rawQuery).slice(0, 10);
}
