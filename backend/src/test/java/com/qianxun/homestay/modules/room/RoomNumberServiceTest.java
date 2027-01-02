package com.qianxun.homestay.modules.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.qianxun.homestay.common.cache.DisplayCacheService;
import com.qianxun.homestay.common.exception.BusinessException;
import com.qianxun.homestay.config.DisplayCacheProperties;
import com.qianxun.homestay.modules.availability.service.AvailabilityService;
import com.qianxun.homestay.modules.room.dto.RoomSaveRequest;
import com.qianxun.homestay.modules.room.entity.RoomEntity;
import com.qianxun.homestay.modules.room.mapper.RoomMapper;
import com.qianxun.homestay.modules.room.service.RoomImageUrlService;
import com.qianxun.homestay.modules.room.service.RoomPriceService;
import com.qianxun.homestay.modules.room.service.impl.RoomServiceImpl;
import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** 验证扩充后的房号和楼层仍通过客房维护入口校验。 */
class RoomNumberServiceTest {
    @Test
    void createsNewSecondFloorRoomsAndRejectsInvalidNumbersAndFloors() {
        RoomMapper mapper = mock(RoomMapper.class);
        AtomicReference<RoomEntity> saved = new AtomicReference<>();
        doAnswer(call -> {
            RoomEntity room = call.getArgument(0);
            room.setId(1L);
            saved.set(room);
            return null;
        }).when(mapper).insert(any(RoomEntity.class));
        when(mapper.findById(1L)).thenAnswer(call -> saved.get());
        RoomServiceImpl service = new RoomServiceImpl(mapper, mock(RoomImageUrlService.class),
                mock(AvailabilityService.class), mock(RoomPriceService.class), mock(DisplayCacheService.class),
                mock(DisplayCacheProperties.class));

        for (String number : new String[] {"204", "205", "206"}) {
            assertThat(service.createRoom(request(number, 2)).number()).isEqualTo(number);
        }
        assertThatThrownBy(() -> service.createRoom(request("207", 2))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.createRoom(request("204", 1))).isInstanceOf(BusinessException.class);
        when(mapper.existsNumber("204")).thenReturn(true);
        assertThatThrownBy(() -> service.createRoom(request("204", 2))).isInstanceOf(BusinessException.class);
    }

    private RoomSaveRequest request(String number, int floor) {
        RoomSaveRequest request = new RoomSaveRequest();
        request.setNumber(number);
        request.setName("客房");
        request.setFloor(floor);
        request.setPrice(new BigDecimal("100.00"));
        request.setCapacity(2);
        return request;
    }
}
