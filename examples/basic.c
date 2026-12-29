#include "csvstride.h"
#include <assert.h>
int main(void) {
    const uint8_t input[] = "a,b\n1,2";
    uint8_t output[64];
    int32_t written = csv_rows(input,sizeof(input)-1,44,1,output,sizeof(output));
    assert(written==21 && output[0]=='[' && output[20]==']');
    uint8_t fields[] = {'a',0,'b',0};
    assert(csv_write(fields,4,2,44,output,sizeof(output))==7 && output[3]==',');
    assert(csv_step(input,sizeof(input)-1,44,0,output,64)==1 && output[3]==3);
    int64_t units[1];
    assert(csv_scaled((const uint8_t*)"12.30",5,2,units,1)==1 && units[0]==1230);
    return 0;
}
