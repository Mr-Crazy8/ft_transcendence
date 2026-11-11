import bcrypt

password= "ww2itp7easw0eq40zyi4ekjrcokuubsrsvfzub61xl34g3ifqrprpkqh59qj92vjulslb20"
# password1 = "8lf9xpdt6slajqsvpbmktlbmmtfuq195ezhcdf4g40hkq0jgvjmp77yfa6opyq2hj8fn863fjnc0jz7p8b9jwwc7jfkpxpprry6xnc5lom5i3ejw22y85fv0ggwxbxh8d8hk5970hri8ou97xfr901lq59k2ssru65wwe84hqcxwif871v2z2wbxqq1opcx0g3seoiqfewfth0x588hvddqc77p4bnnow5dn7afclq2c15xfm71d1fny4ar5mir"
password2 = "1p8fkj31m1itqephj4ggd47f4w2mi669a1gatgmlafr76k7j4z1jyznt1fgo8j630kkrlkaaaaaaaaaaaaaaaaaa"
test = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
# test1 = bcrypt.hashpw(password1.encode(), bcrypt.gensalt()).decode()
test2 = bcrypt.hashpw(password2.encode(), bcrypt.gensalt()).decode()

print(f"hello {test}")
# print(f"hello {test1}")
print(f"hello {test2}")

    # return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()